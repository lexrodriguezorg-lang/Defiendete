"""Transición explícita de una consulta temporal a la cuenta del ciudadano."""
import secrets
import time
import uuid
from fastapi import HTTPException, Request
from pydantic import BaseModel, Field, EmailStr
from typing import Literal
from db.workspace import database, seal, unseal

visits = {}


class Access(BaseModel):
    mode: Literal["register","login"]
    nombre: str = Field(default="",max_length=100)
    email: EmailStr
    password: str = Field(min_length=1,max_length=72)
    thread: str = Field(default="",max_length=120)


def visitor():
    return dict(nombre="Invitado",role="ciudadano",guest=True,email=secrets.token_hex(16)+"@example.invalid")


def local_visit():
    now=time.monotonic()
    for key,(_,expires) in list(visits.items()):
        if expires<=now:
            visits.pop(key)
    if len(visits)>=100:
        raise HTTPException(429,"Límite de sesiones temporales.")
    token=secrets.token_urlsafe(32)
    user=visitor()
    visits["Bearer "+token]=(user,now+28800)
    return dict(access_token=token,user=user)


def current(request):
    key=request.headers.get("authorization")
    if key not in visits:
        return None
    user,expires=visits[key]
    if expires<=time.monotonic():
        visits.pop(key,None)
        raise HTTPException(401,"Sesión temporal vencida.")
    return user


def transfer(source, target, thread):
    from agents import expediente
    from api.routes import chat, workspace
    from api.routes.workspace import now
    if not source.endswith("@example.invalid") or source==target:
        raise HTTPException(403,"Se requiere una visita válida.")
    with database() as db:
        db.execute("BEGIN IMMEDIATE")
        card=chat.scope(db,source,thread)
        rows=db.execute("SELECT seq,request,payload FROM lina_turns WHERE owner=? AND thread=? ORDER BY seq",
                        (source,thread)).fetchall()
        if not rows or not unseal(rows[-1]["payload"]).get("route") or (source,thread) in chat.busy:
            raise HTTPException(409,"Termina la orientación antes de guardarla.")
        existing=db.execute("SELECT revision,payload FROM workspaces WHERE owner=?",(target,)).fetchone()
        value=unseal(existing["payload"]) if existing else workspace.Workspace().model_dump()
        if len(value["processes"])>=100:
            raise HTTPException(409,"No queda espacio para otra consulta.")
        new_id=str(uuid.uuid4())
        # No importar metadatos ni supuestas pruebas enviadas por una sesión anónima.
        statements=[t["text"] for t in (unseal(row["payload"]) for row in rows) if not t.get("route_requested")]
        title=card["title"].strip()[:100] or "Mi consulta"
        record=workspace.Process(id=new_id,title=title).model_dump()
        last=unseal(rows[-1]["payload"])
        if last.get("draft"):
            last["managed"]=expediente.apply(record,last["draft"],original_title=title)
            db.execute("UPDATE lina_turns SET payload=? WHERE owner=? AND thread=? AND seq=?",
                       (seal(last),source,thread,rows[-1]["seq"]))
        else:
            # Compatibilidad con cierres anteriores a la versión 15.
            record["summary"]="\n".join(statements)[:15000]
        value["processes"].append(record)
        rev=(existing["revision"] if existing else 0)+1
        value["revision"]=rev
        payload=seal(value)
        db.execute("INSERT OR REPLACE INTO workspaces VALUES(?,?,?)",(target,rev,payload))
        db.execute("INSERT INTO versions VALUES(?,?,?,?,?)",(target,rev,target,now(),payload))
        db.execute("UPDATE lina_turns SET owner=?,thread=? WHERE owner=? AND thread=?",
                   (target,new_id,source,thread))
        # Una visita solo tiene un hilo. Nunca descartar otro expediente.
        if db.execute("SELECT 1 FROM lina_turns WHERE owner=?",(source,)).fetchone():
            raise HTTPException(409,"La visita contiene otra conversación. Se conservan ambas.")
        db.execute("DELETE FROM workspaces WHERE owner=?",(source,))
        db.execute("DELETE FROM versions WHERE owner=?",(source,))

        return new_id


async def access(body, user):
    from api.routes import auth, chat
    if not user.get("guest"):
        raise HTTPException(403,"Ya hay una cuenta activa.")
    if body.thread:
        _,rows,_=chat.read(user["email"],body.thread,limit=1)
        if not rows or not rows[0].get("route"):
            raise HTTPException(409,"La ruta todavía no está preparada.")
    elif body.mode!="login":
        raise HTTPException(422,"Elige una consulta para guardar.")
    fields=dict(email=body.email,password=body.password,role="ciudadano")
    if body.mode=="register":
        if not body.nombre.strip():
            raise HTTPException(422,"Indica un nombre.")
        result=await auth.register(auth.RegisterRequest(**fields,nombre=body.nombre.strip()))
    else:
        result=await auth.login(auth.LoginRequest(**fields))
    thread=transfer(user["email"],result.user.email,body.thread) if body.thread else ""
    return dict(user=result.user.model_dump(),access_token=result.access_token,thread=thread)


async def local_access(body: Access, request: Request):
    user=current(request)
    if not user:
        raise HTTPException(401,"Sesión temporal vencida.")
    result=await access(body,user)
    visits.pop(request.headers["authorization"],None)
    return result
