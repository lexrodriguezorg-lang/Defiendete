"""Authenticated case preparation and explicit professional review."""

import hashlib
import os
import re
import uuid
from datetime import datetime, timezone
from typing import Literal
from urllib.parse import quote
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Response
from pydantic import BaseModel, Field, field_validator
from api.routes.auth import get_current_user
from db.workspace import database, seal, unseal, cipher, get_user

router = APIRouter()


def now():
    return datetime.now(timezone.utc).isoformat()


def authorize(owner, user, edit=False):
    if user["email"] == owner:
        return
    if not edit and user["role"] == "abogado":
        with database() as db:
            grant = db.execute(
                "SELECT 1 FROM grants WHERE owner=? AND lawyer=?",
                (owner, user["email"]),
            ).fetchone()
        if grant:
            return
    raise HTTPException(404, "Expediente no disponible")


class Action(BaseModel):
    id: str
    title: str = Field(max_length=300)
    actor: str = "Ciudadano"
    status: Literal["preparar", "listo", "completada", "radicado", "respuesta"] = "preparar"
    receipt: str = ""
    submitted_at: str = ""
    deadline: str = ""
    deadline_source: str = ""


class CaseEvent(BaseModel):
    day: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")
    text: str = Field(min_length=1,max_length=500)
    source: str = Field(min_length=1,max_length=300)


class Process(BaseModel):
    kind: Literal["chat","case"] = "case"
    events: list[CaseEvent] = Field(default_factory=list,max_length=100)
    id: str = Field(min_length=1,max_length=120)
    relation: str = Field(default="",max_length=600)
    evidence: str = Field(default="",max_length=500)
    title: str = Field(max_length=300)
    authority: str = ""
    reference: str = ""
    verification: str = "Por verificar"
    role: str = "Por confirmar"
    summary: str = Field(default="", max_length=15000)
    sources: list[str] = Field(default_factory=list, max_length=100)
    pending: list[str] = Field(default_factory=list, max_length=100)
    actions: list[Action] = Field(default_factory=list, max_length=100)

    @field_validator("kind", mode="before")
    @classmethod
    def stored_kind(cls, value):
        # La vinculación es una vista del radicado. Nunca se acepta desde el cliente.
        return "case" if value == "linked" else value


class Workspace(BaseModel):
    revision: int = 0
    title: str = "Mi expediente"
    processes: list[Process] = Field(default_factory=list, max_length=100)


def case_groups(cards):
    """Agrupar dentro de una cuenta, sin fusionar ni reescribir expedientes."""
    first = {}
    links = {}
    for card in cards:
        if card.get("kind") == "chat":
            continue
        reference = re.sub(r"[ -]", "", card.get("reference") or "")
        if re.fullmatch(r"[0-9]{23}", reference):
            primary = first.setdefault(reference, card["id"])
            if primary != card["id"]:
                links[card["id"]] = primary
    return links


def keep_group_members(previous, incoming):
    """Conservar el original y los anexos ocultos al guardar una vista filtrada."""
    links = case_groups(previous)
    if not links:
        return incoming
    grouped = set(links) | set(links.values())
    submitted = {p.id: p for p in incoming}
    ordered = []
    for old in previous:
        if old["id"] in submitted:
            ordered.append(submitted.pop(old["id"]))
        elif old["id"] in grouped:
            ordered.append(Process.model_validate(old))
    ordered.extend(submitted.values())
    if len(ordered) > 100:
        raise HTTPException(422, "No queda espacio para otra consulta.")
    return ordered


@router.get("")
def read_workspace(owner: str = "", user=Depends(get_current_user)):
    owner = owner or user["email"]
    authorize(owner, user)
    with database() as db:
        row = db.execute("SELECT * FROM workspaces WHERE owner=?", (owner,)).fetchone()
        first_turns={}
        if db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='lina_turns'").fetchone():
            first_turns={r["thread"]:r["payload"] for r in db.execute(
                "SELECT thread,payload FROM lina_turns WHERE owner=? AND seq=1",(owner,))}
        files = db.execute(
            "SELECT metadata FROM files WHERE owner=?", (owner,)
        ).fetchall()
        reviews = db.execute(
            "SELECT * FROM reviews WHERE owner=? ORDER BY created", (owner,)
        ).fetchall()
        grants = db.execute(
            "SELECT lawyer FROM grants WHERE owner=?", (owner,)
        ).fetchall()
    value = unseal(row["payload"]) if row else Workspace().model_dump()
    for card in value["processes"]:
        card["has_chat"]=card["id"] in first_turns
        if card["has_chat"] and not any(card.get(k) for k in
                ("summary","authority","reference","actions","events","sources","pending","relation","evidence")):
            first=unseal(first_turns[card["id"]])
            if not first.get("route") and first.get("text") and card["title"]==first["text"][:64] and card.get("role","Por confirmar")=="Por confirmar" and card.get("verification","Por verificar")=="Por verificar":
                card["kind"]="chat"
    if owner!=user["email"]:
        value["processes"]=[card for card in value["processes"] if card.get("kind")!="chat"]
    links = case_groups(value["processes"])
    for card in value["processes"]:
        if card.get("kind") == "chat":
            card["case_id"] = None
        else:
            card["case_id"] = links.get(card["id"], card["id"])
            card["kind"] = "linked" if card["id"] in links else "case"
    value["revision"] = row["revision"] if row else 0
    return {
        **value,
        "owner": owner,
        "files": [unseal(f["metadata"]) for f in files],
        "lawyers": [g["lawyer"] for g in grants],
        "reviews": [
            {
                **unseal(r["payload"]),
                "actor": r["actor"],
                "created": r["created"],
                "id": r["id"],
            }
            for r in reviews
        ],
    }


@router.put("")
def save_workspace(body: Workspace, user=Depends(get_current_user)):
    owner = user["email"]
    if user["role"] != "ciudadano":
        raise HTTPException(
            403, "Las observaciones profesionales se registran en revisión"
        )
    if user.get("guest") and len(body.processes)!=1:
        raise HTTPException(422,"Una consulta por visita.")
    process_ids = [p.id for p in body.processes]
    if len(set(process_ids)) != len(process_ids):
        raise HTTPException(422, "Identificadores repetidos")
    with database() as db:
        db.execute("BEGIN IMMEDIATE")
        row = db.execute(
            "SELECT revision,payload FROM workspaces WHERE owner=?", (owner,)
        ).fetchone()
        previous = unseal(row["payload"])["processes"] if row else []
        if user.get("guest") and previous and previous[0]["id"] != process_ids[0]:
            raise HTTPException(409,"Conserva la consulta actual.")
        revision = row["revision"] if row else 0
        if body.revision != revision:
            raise HTTPException(
                409, "Hay cambios más recientes. Recarga antes de guardar."
            )
        body.processes = keep_group_members(previous, body.processes)
        action_ids = [a.id for p in body.processes for a in p.actions]
        if len(set(action_ids)) != len(action_ids):
            raise HTTPException(422, "Identificadores repetidos")
        for process in body.processes:
            if process.relation.strip() and not process.evidence.strip():
                raise HTTPException(422, "Añade el soporte de la relación o déjala pendiente.")
            for action in process.actions:
                if action.status in ("radicado", "respuesta"):
                    receipt = db.execute(
                        "SELECT 1 FROM files WHERE id=? AND owner=?",
                        (action.receipt, owner),
                    ).fetchone()
                    if not receipt or not action.submitted_at:
                        raise HTTPException(
                            422, "Adjunta la constancia y fecha de radicación"
                        )
                if action.deadline and not action.deadline_source:
                    raise HTTPException(422, "Indica la fuente del plazo")
        payload = body.model_dump()
        payload["revision"] = revision + 1
        encrypted = seal(payload)
        db.execute(
            "INSERT INTO workspaces VALUES (?,?,?) ON CONFLICT(owner) DO UPDATE SET revision=excluded.revision,payload=excluded.payload",
            (owner, revision + 1, encrypted),
        )
        db.execute(
            "INSERT INTO versions VALUES (?,?,?,?,?)",
            (owner, revision + 1, owner, now(), encrypted),
        )
    return read_workspace(user=user)


@router.post("/files", status_code=201)
async def upload_file(file: UploadFile = File(...), user=Depends(get_current_user)):
    data = await file.read(25 * 1024 * 1024 + 1)
    if not data or len(data) > 25 * 1024 * 1024:
        raise HTTPException(413, "Adjunta un archivo de hasta 25 MB")
    file_id = str(uuid.uuid4())
    metadata = {
        "id": file_id,
        "name": (file.filename or "archivo")[:240],
        "size": len(data),
        "sha256": hashlib.sha256(data).hexdigest(),
        "created": now(),
    }
    with database() as db:
        db.execute(
            "INSERT INTO files VALUES (?,?,?,?)",
            (file_id, user["email"], seal(metadata), cipher().encrypt(data)),
        )
    return metadata


@router.get("/files/{file_id}")
def download_file(file_id: str, user=Depends(get_current_user)):
    with database() as db:
        row = db.execute("SELECT * FROM files WHERE id=?", (file_id,)).fetchone()
    if not row:
        raise HTTPException(404, "Archivo no disponible")
    authorize(row["owner"], user)
    metadata = unseal(row["metadata"])
    return Response(
        cipher().decrypt(row["content"]),
        media_type="application/octet-stream",
        headers={
            "Content-Disposition": "attachment; filename*=UTF-8''"
            + quote(metadata["name"], safe=""),
            "Cache-Control": "no-store",
            "X-Content-Type-Options": "nosniff",
        },
    )


class Grant(BaseModel):
    email: str


@router.post("/grants")
def grant_access(body: Grant, user=Depends(get_current_user)):
    lawyer = get_user(body.email)
    verified = {
        email.strip() for email in os.environ.get("DEF_VERIFIED_LAWYERS", "").split(",")
    }
    if (
        user["role"] != "ciudadano"
        or not lawyer
        or lawyer["role"] != "abogado"
        or body.email not in verified
    ):
        raise HTTPException(
            422,
            "El profesional debe tener cuenta y tarjeta profesional verificada por el operador",
        )
    with database() as db:
        db.execute(
            "INSERT OR IGNORE INTO grants VALUES (?,?)", (user["email"], body.email)
        )
    return {"granted": True}


@router.delete("/grants/{email}")
def revoke_access(email: str, user=Depends(get_current_user)):
    with database() as db:
        db.execute(
            "DELETE FROM grants WHERE owner=? AND lawyer=?", (user["email"], email)
        )
    return {"revoked": True}


@router.get("/assigned")
def assigned(user=Depends(get_current_user)):
    with database() as db:
        rows = db.execute(
            "SELECT owner FROM grants WHERE lawyer=?", (user["email"],)
        ).fetchall()
    return [row["owner"] for row in rows]


class Review(BaseModel):
    owner: str
    process_id: str
    text: str = Field(min_length=5, max_length=10000)
    decision: Literal["observacion", "aceptar", "pedir_aclaracion"] = "observacion"


@router.post("/reviews", status_code=201)
def review(body: Review, user=Depends(get_current_user)):
    authorize(body.owner, user)
    if body.decision != "observacion" and user["email"] != body.owner:
        raise HTTPException(403, "La decisión sobre un ajuste corresponde al titular")
    with database() as db:
        record = db.execute(
            "SELECT payload FROM workspaces WHERE owner=?", (body.owner,)
        ).fetchone()
        if not record or body.process_id not in {
            p["id"] for p in unseal(record["payload"])["processes"]
        }:
            raise HTTPException(404, "Actuación no disponible")
        db.execute(
            "INSERT INTO reviews VALUES (?,?,?,?,?)",
            (
                str(uuid.uuid4()),
                body.owner,
                user["email"],
                now(),
                seal(body.model_dump()),
            ),
        )
    return {"saved": True}
