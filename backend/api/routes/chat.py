"""Chat ciudadano. El servidor decide titular, actuación, historial y evidencia."""
import io
import json
import logging
import os
import re
import time
import uuid
from status_lina import record
from logging.handlers import RotatingFileHandler

import httpx
import psutil
from fastapi import APIRouter, Depends, HTTPException, UploadFile
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, ConfigDict, Field

from agents import expediente, contraste, cortesia
from agents.assistant import check, Unsupported, misattributed, messages, recovery_prompt, read_recovery, role_check
from api.routes.auth import get_current_user
from config import get_settings
from db.workspace import database, seal, unseal
from llm import _validate_local
from agents.investigacion import investigate
from agents.correo import Mailbox, mail_problem, direct_mail, clean
from api.routes.gmail import session

router = APIRouter()
busy = set()
log = logging.getLogger("lina.metrics")
log.setLevel(logging.INFO)
logging.getLogger("httpx").setLevel(logging.WARNING)


def audit(stats):
    try:
        if not log.handlers and os.getenv("LINA_LOG"):
            log.addHandler(RotatingFileHandler(os.environ["LINA_LOG"], maxBytes=500000,
                           backupCount=2, encoding="utf-8"))
        stats["at"] = int(time.time())
        stats["backend_mib"] = round(psutil.Process().memory_info().rss/1048576)
        record("Último turno de Lina",**stats)
        log.info(json.dumps(stats))
    except Exception:
        log.warning("metrics_unavailable")


def endpoint():
    s=get_settings()
    if (s.llm_provider!="ollama" or s.ollama_model not in {"lina","lina:latest"}
            or s.embedding_provider!="local" or _validate_local(s)!="http://127.0.0.1:11434"):
        raise HTTPException(503,"Lina solo admite inferencia local.")
    return s.ollama_base_url.rstrip("/")


def citizen(user=Depends(get_current_user)):
    if user["role"]!="ciudadano":
        raise HTTPException(403,"El chat es privado para el ciudadano.")
    return user["email"]


def scope(db, owner, case):
    db.execute("""CREATE TABLE IF NOT EXISTS lina_turns(
        owner TEXT, thread TEXT, seq INTEGER, request TEXT, payload BLOB NOT NULL,
        PRIMARY KEY(owner, thread, seq), UNIQUE(owner, thread, request))""")
    row=db.execute("SELECT payload FROM workspaces WHERE owner=?",(owner,)).fetchone()
    if row:
        for item in unseal(row[0])["processes"]:
            if item["id"]==case:
                return item
    raise HTTPException(404,"Actuación no disponible.")


def read(owner, case, limit=None):
    with database() as db:
        card=scope(db,owner,case)
        rows=db.execute("""SELECT seq,payload,request FROM lina_turns
                 WHERE owner=? AND thread=? ORDER BY seq DESC LIMIT ?""",
                 (owner,case,limit or -1)).fetchall()
    return card,[dict(unseal(r["payload"]),request=r["request"]) for r in reversed(rows)],rows[0]["seq"] if rows else 0


def save(owner, case, revision, request, value):
    with database() as db:
        db.execute("BEGIN IMMEDIATE")
        scope(db,owner,case)
        if value.get("draft") and not owner.endswith("@example.invalid"):
            expediente.update(db,owner,case,value)
        db.execute("INSERT INTO lina_turns VALUES(?,?,?,?,?)",
                   (owner,case,revision+1,request,seal(value)))


class Turn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    text: str = Field(min_length=1,max_length=4500)
    thread: str = Field(min_length=1,max_length=120)
    revision: int = Field(ge=0)
    request: uuid.UUID
    route: bool = Field(default=False,strict=True)
    gmail: bool = Field(default=False,strict=True)
    gmail_account: str | None = Field(default=None,max_length=320)
    document: str = Field(default="",max_length=96000)


@router.get("/lina")
def history(thread:str, owner=Depends(citizen)):
    _,turns,revision=read(owner,thread)
    declarations=[]
    for item in turns:
        if not item.get("route_requested"):
            declarations.append(item["text"])
        item.pop("research",None)
        item.pop("managed",None)
        item["social"]=cortesia.is_social(item)
        draft=item.pop("draft",None)
        if item.get("answer") and not item.get("mail_status"):
            try:
                role_check(item["answer"],declarations,draft)
            except Unsupported:
                item["excluded"]=True
        if draft:
            item["organized"]=True
        if owner.endswith("@example.invalid") and item.get("route"):
            text,request=item["text"],item["request"]
            item.clear()
            item.update(text=text,request=request,route=True,locked=True)
            continue
        if any(h.get("gmail_id") for h in (item.get("hits") or [])) and not any(map(direct_mail,item["hits"])):
            item["unverified_mail"]=True
        if misattributed(item.get("answer","")):
            item["excluded"] = True
    return {"turns":turns,"revision":revision}


@router.post("/extract")
def extract(file:UploadFile, owner=Depends(citizen)):
    raw=file.file.read(5242881)
    if not 0<len(raw)<=5242880:
        raise HTTPException(413,"El archivo debe pesar entre 1 byte y 5 MB.")
    try:
        if raw.startswith(b"%PDF"):
            from pypdf import PdfReader
            pdf=PdfReader(io.BytesIO(raw))
            if pdf.is_encrypted or len(pdf.pages)>40:
                raise ValueError
            out="\n".join(f"Pág. {i+1} · {t}" for i,page in enumerate(pdf.pages)
                          if (t:=(page.extract_text() or "").strip()))
        elif (file.filename or "").lower().endswith(".txt"):
            out=raw.decode("utf-8-sig").strip()
        else:
            raise ValueError
        if not out or "\0" in out: raise ValueError
        return {"text":out[:96000],"partial":len(out)>96000}
    except Exception:
        raise HTTPException(422,"Se requiere TXT UTF-8 o PDF con texto, sin contraseña, hasta 40 páginas. Sin OCR.")


def event(**value):
    return json.dumps(value,ensure_ascii=False)+"\n"


class Incomplete(Exception):
    pass


def mail_schema(refs):
    return {"type":"object","additionalProperties":False,"required":["hallazgos","cierre"],
            "properties":{"hallazgos":{"type":"array","minItems":1,"maxItems":4,
                "items":{"type":"object","additionalProperties":False,
                    "required":["fuente","cita","alcance"],
                    "properties":{"fuente":{"type":"integer","enum":refs},
                                  "cita":{"type":"string"},"alcance":{"type":"string"}}}},
                "cierre":{"type":"string"}}}


def mail_answer(raw,hits):
    """La coincidencia literal prueba la cita, no la interpretación jurídica."""
    try:
        obj=json.loads(raw)
        rows=obj["hallazgos"]
        if not isinstance(rows,list) or not 1<=len(rows)<=4:
            raise Unsupported
        out=[]
        for row in rows:
            index=row["fuente"]
            if type(index) is not int or not 1<=index<=len(hits):
                raise Unsupported
            h=hits[index-1]
            quote=clean(row["cita"])
            if not direct_mail(h) or not 15<=len(quote)<=240 or quote not in clean(h["text"]):
                raise Unsupported
            explanation=clean(row["alcance"])
            if not explanation or re.search(r"\[\d+\]",explanation):
                raise Unsupported
            check(explanation,0)
            out.append(f"«{quote}» [{index}]\n{explanation}")
        end=clean(obj["cierre"])
        check(end,0)
        return "\n\n".join(out+[end]).strip()
    except (TypeError,KeyError,ValueError,AttributeError) as exc:
        raise Unsupported from exc


async def generate(turn, owner, card, previous, base, mail=None):
    start=time.monotonic()
    stats={"result":"cancelled","source_count":0}
    def elapsed(): return round((time.monotonic()-start)*1000)
    try:
        async with httpx.AsyncClient(base_url=base,trust_env=False,timeout=httpx.Timeout(180,connect=4)) as c:
            model=(await c.post("/api/show",json={"model":"lina"})).raise_for_status().json()
            if model.get("details",{}).get("family")!="gemma3" or model.get("remote_host") or model.get("remote_model"):
                raise Incomplete
            if not (model.get("system") or "").strip():
                raise Incomplete
            # Conservar el modelo local, sin reinsertar sus antiguos guiones de
            # entrevista y ejemplos en el contexto probatorio de cada respuesta.
            persona=cortesia.PERFIL
            yield event(progress="Evaluando qué revisar en Gmail…" if mail and mail.explicit else "Preparando respuesta…")
            previous=[dict(item,answer="") if not item.get("reviewed") or misattributed(item.get("answer","")) else item for item in previous]
            declarations=[]
            for row in previous:
                if not row.get("route_requested"):
                    declarations.append(row["text"])
                if row.get("answer") and not row.get("mail_status"):
                    try:
                        role_check(row["answer"],declarations,row.get("draft"))
                    except Unsupported:
                        row["answer"]=""
            if owner.endswith("@example.invalid"):
                previous=[dict(item,answer="") if item.get("route") else item for item in previous]
            prompt,source,hits,trace=await investigate(c,persona,card,previous,turn,stats,mail)
            last=trace[-1] if trace else {}
            if last.get("tool")=="solicitar_gmail":
                # La petición se queda en el editor hasta la decisión del ciudadano.
                stats["result"]="gmail_permission_requested"
                yield event(done=True,needs_gmail=True)
                return
            if mail is not None and mail.explicit and not mail.searched:
                stats["result"]="gmail_no_query"
                question=last.get("query","").strip() if last.get("tool")=="aclarar_busqueda" else ""
                if question.endswith("?"):
                    try:
                        check(question,0)
                    except Unsupported:
                        question=""
                else:
                    question=""
                yield event(error="No se consultó Gmail. "+(question or "Lina no pudo formular la búsqueda. Añade un remitente o un asunto."))
                return
            issue=mail_problem(mail,hits)
            if issue:
                stats["result"]="gmail_without_evidence"
                yield event(error=issue)
                return
            stats.update(source_count=len(hits),source=source or "Sin herramientas")
            omitted=len(prompt)-2<2*turn.revision
            mail_status = None
            if mail is not None and mail.searched:
                count = len({h["gmail_id"] for h in hits if h.get("gmail_id")})
                mail_status = ("Lectura parcial de Gmail. Revisa las fuentes." if any(
                        r.get("failed") and r["tool"] in {"leer_correo","leer_adjunto"} for r in trace
                    ) else "Gmail · Extractos de "+str(count)+(" mensaje" if count==1 else " mensajes"))
            yield event(source=source,windowed=omitted,mail_status=mail_status)
            data={"model":"lina","stream":True,"messages":prompt,
                  "options":{"num_ctx":8192,"num_predict":2048,"temperature":0.25}}
            cited = [i for i,h in enumerate(hits,1) if direct_mail(h)]
            evidence_only=False
            route=bool(turn.route or stats.get("orientation")) and not cited
            service=draft=None
            if route:
                prompt=expediente.closure_prompt(prompt,previous,turn)
                data.update(stream=False,format=expediente.schema(),messages=prompt)
            if cited:
                data.update(stream=False,format=mail_schema(cited))
                prompt[0]["content"] += (
                    "\nEntrega una lista breve de hallazgos. En cada uno elige la fuente Gmail numerada, "
                    "copia en cita un fragmento literal continuo de su texto (15 a 240 caracteres) y explica "
                    "su alcance en una frase sencilla. No narres búsquedas ni incluyas enlaces. "
                    "No atribuyas intenciones. En cierre, indica solo qué falta comprobar o una pregunta decisiva."
                )
            recovering=withheld=False
            for attempt in range(2):
                answer=""
                draft=service=None
                stage="generacion"
                try:
                    if cited or route or recovering:
                        if not recovering:
                            yield event(progress="Preparando tu orientación inicial…" if route else "Comprobando citas…")
                        frame=(await c.post("/api/chat",json=data)).raise_for_status().json()
                        if (frame.get("model") not in ("lina","lina:latest") or not frame.get("done")
                            or frame.get("message",{}).get("tool_calls") or frame.get("error")):
                            raise Incomplete
                        stats.update(input_tokens=frame.get("prompt_eval_count"),output_tokens=frame.get("eval_count"),
                                     eval_ns=frame.get("eval_duration"),generation_ms=elapsed())
                        if frame.get("done_reason") not in ("stop",None):
                            raise Unsupported
                        if recovering:
                            answer=read_recovery(frame["message"]["content"])
                        elif route:
                            answer,service,draft=expediente.build(frame["message"]["content"],hits,previous,turn)
                        else:
                            answer=mail_answer(frame["message"]["content"],hits)
                    else:
                        pending=answer=""
                        async with c.stream("POST","/api/chat",json=data) as response:
                            response.raise_for_status()
                            async for line in response.aiter_lines():
                                if not line: continue
                                frame=json.loads(line)
                                msg=frame.get("message") or {}
                                if frame.get("error") or msg.get("tool_calls") or frame.get("model") not in ("lina","lina:latest"):
                                    raise Incomplete
                                pending+=msg.get("content","")
                                if pending: stats.setdefault("first_token_ms",elapsed())
                                done=frame.get("done") is True
                                if done and frame.get("done_reason") not in (None,"stop"):
                                    raise Incomplete
                                if done:
                                    answer=pending
                                    if not answer.strip():raise Incomplete
                                    stats.update(input_tokens=frame.get("prompt_eval_count"),output_tokens=frame.get("eval_count"),
                                                 eval_ns=frame.get("eval_duration"),generation_ms=elapsed())
                                    break
                            else: raise Incomplete
                    if not cited:
                        stage="coherencia"
                        yield event(progress="Contrastando el borrador con tus datos…")
                        check(answer,len(hits))
                        role_check(answer,[x["text"] for x in previous if not x.get("route_requested")]+[turn.text],draft)
                        stage="contraste"
                        await contraste.review(c,turn,previous,card,hits,answer,draft,stats)
                    break
                except Unsupported as rejection:
                    stats.setdefault("reject_stage",[]).append(stage)
                    stats.setdefault("rejections",[]).append(rejection.reason)
                    stats["validation_reason"]=rejection.reason
                    stats["validation_failures"]=attempt+1
                    if attempt:
                        if not cited:
                            # Guardar solo el relato original en el hilo privado. Nunca el borrador fallido.
                            withheld=True
                            route=False
                            draft=service=None
                            answer=""
                            hits=[]
                            break
                        evidence_only=True
                        answer=""
                        mail_status="Hay extractos de Gmail, pero no se pudo validar la interpretación. Consulta los textos originales."
                        yield event(mail_status=mail_status,evidence_only=True,progress="")
                        break
                    yield event(reset=True,progress="Revisando el respaldo de la respuesta…")
                    if not cited:
                        clean_history=[dict(row,answer="") for row in previous]
                        data["options"]["temperature"]=0
                        if not route:
                            recovering=True
                            data.update(stream=False,messages=recovery_prompt(clean_history,turn,social=bool(stats.get("social"))),
                                        format={"type":"object","required":["respuesta"],
                                                "additionalProperties":False,
                                                "properties":{"respuesta":{"type":"string","maxLength":360}}})
                            data["options"]["num_predict"]=180
                            if not stats.get("social"):
                                data["messages"][0]["content"]+="\n"+contraste.revision_hint(rejection.reason)
                            continue
                        prompt=messages(persona,card,clean_history,turn.text,hits,turn.document)
                        prompt=expediente.closure_prompt(prompt,clean_history,turn)
                        data.update(stream=False,format=expediente.schema(),messages=prompt)
                        prompt[0]["content"]+="\n"+contraste.revision_hint(rejection.reason)
                    prompt[0]["content"] += (
                        "\nReformula brevemente. Describe únicamente lo respaldado, sin afirmar gestiones propias "
                        "ni acceso a portales. Usa números de fuente válidos y citas literales sin elipsis."
                    )
            try:
                ps=(await c.get("/api/ps",timeout=1)).json()["models"]
                stats["model_vram_bytes"]=next(x["size_vram"] for x in ps if x["name"] in {"lina","lina:latest"})
            except Exception:
                pass
            value=dict(withheld=withheld,protocol=10,reviewed=stats.get("review")=="ok",route=route,route_requested=turn.route,service=service,evidence_only=evidence_only,recorded_at=int(time.time()),research=trace,text=turn.text,document=turn.document,answer=answer,hits=hits,source=source,windowed=omitted,mail_status=mail_status)
            value["social"]=bool(stats.get("social"))
            if withheld:
                # Códigos de control sin el texto de los borradores descartados.
                value["checks"]=[dict(stage=s,reason=r) for s,r in zip(stats.get("reject_stage",[]),stats.get("rejections",[]))]
            if draft:
                value["draft"]=draft
            stats["first_visible_ms"]=elapsed()
            if os.getenv("LINA_VALIDATION")=="1":
                value["metrics"]=dict(stats,result="ok")
            save(owner,turn.thread,turn.revision,str(turn.request),value)
            stats["result"]="withheld" if withheld else "evidence_only" if evidence_only else "ok"
            if route and owner.endswith("@example.invalid"):
                yield event(done=True,route=True,locked=True,revision=turn.revision+1,hits=[],progress="")
                return
            if answer:
                for offset in range(0,len(answer),180):
                    yield event(delta=answer[offset:offset+180],progress="")
            yield event(done=True,withheld=withheld,checks=value.get("checks",[]),social=value["social"],route=route,organized=bool(draft),service=service,revision=turn.revision+1,hits=hits,evidence_only=evidence_only,progress="")
    except Exception as exc:
        stats["result"]=type(exc).__name__
        detail="No se completó el turno. Recarga el historial antes de reintentar."
        if isinstance(exc,Unsupported):
            detail={"plantilla":"Lina devolvió una plantilla incompleta. No se incorporó al expediente.",
                    "hechos":"El borrador no coincidía con el relato disponible. No se guardó.",
                    "control":"No se pudo comprobar el borrador. El expediente no cambió.",
                    "expediente":"No se pudo completar el cierre estructurado.",
                    "gestion":"La respuesta contenía una gestión o enlace que no se pudo verificar.",
                    "identidad":"La respuesta atribuía a Lina un cargo sin respaldo.",
                    "referencia":"La respuesta citaba una fuente que no estaba disponible."}.get(exc.reason,"La respuesta carecía de respaldo suficiente.")
            detail+=" Tu mensaje sigue en el editor."
        elif isinstance(exc,httpx.HTTPError):
            detail="No se pudo completar la conexión con Lina en Ollama. Revisa el arranque."
        elif isinstance(exc,Incomplete):
            detail="La generación quedó incompleta o no era de Lina local. Prueba una petición más breve."
        yield event(error=detail)
    finally:
        stats["elapsed_ms"]=elapsed()
        busy.discard((owner,turn.thread))
        audit(stats)


@router.post("/lina")
async def converse(turn:Turn,owner=Depends(citizen)):
    base=endpoint()
    if not turn.text.strip(): raise HTTPException(422,"Escribe un mensaje.")
    key=(owner,turn.thread)
    card,old,n=read(*key,limit=60)
    if key in busy or turn.revision!=n or any(t["request"]==str(turn.request) for t in old):
        raise HTTPException(409,"Otro turno está en curso o ya se guardó. Recarga el historial.")
    if turn.route and not any(not cortesia.is_social(row) for row in old if not row.get("route_requested")):
        raise HTTPException(422,"Cuéntanos primero qué ocurrió y qué quieres resolver.")
    mail=None
    if owner.endswith("@example.invalid") and (turn.gmail or turn.gmail_account or turn.document):
        raise HTTPException(403,"Consulta inicial solo por texto.")
    if turn.gmail:
        grant=session(owner)
        if not grant or os.getenv("LINA_VALIDATION")=="1":
            raise HTTPException(409,"Vuelve a conectar Gmail para esta consulta.")
        if not turn.gmail_account or turn.gmail_account!=grant["account"]:
            raise HTTPException(409,"La cuenta conectada cambió. Comprueba Gmail y verifica el permiso de esta consulta.")
        mail=Mailbox(owner,grant,turn.thread)
        if mail.permission is None:
            raise HTTPException(409,"Gmail está pausado para esta consulta. Actualiza la conexión.")
    busy.add(key)
    return StreamingResponse(generate(turn,owner,card,old,base,mail),media_type="application/x-ndjson")


class Evaluation(BaseModel):
    model_config = ConfigDict(extra="forbid")
    thread: str = Field(min_length=1,max_length=120)
    request: uuid.UUID
    useful: bool | None = Field(default=None,strict=True)
    interested: bool | None = Field(default=None,strict=True)


@router.put("/valoracion")
def evaluate(body:Evaluation,owner=Depends(citizen)):
    with database() as db:
        db.execute("BEGIN IMMEDIATE")
        scope(db,owner,body.thread)
        key=(owner,body.thread,str(body.request))
        row=db.execute("SELECT payload FROM lina_turns WHERE owner=? AND thread=? AND request=?",key).fetchone()
        if not row:
            raise HTTPException(404,"Consulta no disponible.")
        item=unseal(row["payload"])
        if not item.get("route") or (body.interested is not None and not item.get("service")):
            raise HTTPException(422,"No hay una ruta o un servicio disponible.")
        result=item.setdefault("evaluation",{})
        result.update(body.model_dump(include={"useful","interested"},exclude_none=True))
        db.execute("UPDATE lina_turns SET payload=? WHERE owner=? AND thread=? AND request=?",(seal(item),*key))
        return result
