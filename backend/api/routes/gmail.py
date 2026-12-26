"""Gmail de escritorio. Solo lectura, por ciudadano y durante la sesión local."""
import base64
import hashlib
import json
import os
import re
import secrets
import time
from threading import Lock
from urllib.parse import urlencode

import httpx
from pydantic import BaseModel, Field, StrictBool
from fastapi import APIRouter, Depends, HTTPException, Request, Response, UploadFile
from fastapi.responses import RedirectResponse

from api.routes.auth import get_current_user
from db.workspace import database, seal, unseal

router = APIRouter()
SCOPE = "https://www.googleapis.com/auth/gmail.readonly"
BASE = "https://gmail.googleapis.com/gmail/v1/users/me"
CALLBACK = "http://127.0.0.1:8010/api/gmail/callback"
pending = {}
sessions = {}
lock = Lock()


def owner(user=Depends(get_current_user)):
    if user["role"]!="ciudadano" or os.getenv("LINA_VALIDATION")=="1":
        raise HTTPException(403,"Solo en el chat privado.")
    return user["email"]


def config(email, new=None):
    with database() as db:
        db.execute("CREATE TABLE IF NOT EXISTS mail_clients(owner TEXT PRIMARY KEY, config BLOB NOT NULL)")
        if new is not None:
            db.execute("INSERT OR REPLACE INTO mail_clients VALUES(?,?)",(email,seal(new)))
        row=db.execute("SELECT config FROM mail_clients WHERE owner=?",(email,)).fetchone()
        return unseal(row[0]) if row else None


def session(email):
    with lock:
        item=sessions.get(email)
        if item and item["expires"]>time.monotonic():
            return item
        sessions.pop(email,None)
    return None


@router.get("/status")
def status(email=Depends(owner)):
    item=session(email)
    result={"configured":bool(config(email)), "account":item["account"] if item else None}
    if item:
        with lock:
            result["threads"]=sorted(item.get("threads",{}))
    return result


class Access(BaseModel):
    thread: str = Field(min_length=1,max_length=120)
    account: str
    enabled: StrictBool


@router.put("/access")
def access(data:Access,email=Depends(owner)):
    grant=session(email)
    with lock:
        if not grant or sessions.get(email) is not grant or grant["account"]!=data.account:
            raise HTTPException(409,"La sesión de Gmail cambió. Vuelve a conectar.")
        threads=grant.setdefault("threads",{})
        if data.enabled:
            if len(threads)>=100 and data.thread not in threads:
                raise HTTPException(409,"Demasiadas consultas habilitadas.")
            threads.setdefault(data.thread,object())
        else:
            threads.pop(data.thread,None)
    return status(email)


@router.post("/client")
def install(file:UploadFile, email=Depends(owner)):
    try:
        data=json.loads(file.file.read(16385))["installed"]
        cid,secret=data["client_id"],data["client_secret"]
        if not re.fullmatch(r"[a-zA-Z0-9_-]{5,200}\.apps\.googleusercontent\.com",cid):
            raise ValueError
        if not re.fullmatch(r"[a-zA-Z0-9_-]{8,200}",secret):
            raise ValueError
    except (ValueError,KeyError,TypeError):
        raise HTTPException(422,"Selecciona el JSON de un cliente OAuth de escritorio de Google.")
    config(email,{"client_id":cid,"client_secret":secret})
    disconnect(email)
    return {"configured":True}


@router.delete("/session")
def disconnect(email=Depends(owner)):
    with lock:
        sessions.pop(email,None)
        for key in list(pending):
            if pending[key][0]==email:
                del pending[key]
    return {"connected":False}


@router.post("/connect")
def connect(response:Response,email=Depends(owner),thread:str="",new_case:bool=False):
    if len(thread)>120 or (new_case and not re.fullmatch(r"[0-9a-f-]{36}",thread)):
        raise HTTPException(422,"Consulta inválida.")
    cfg=config(email)
    if not cfg:
        raise HTTPException(409,"Falta configurar el cliente de Google.")
    state,verifier,binding=[secrets.token_urlsafe(48) for _ in range(3)]
    challenge=base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).decode().rstrip("=")
    with lock:
        for key,item in list(pending.items()):
            if item[0]==email or item[3]<time.monotonic():
                del pending[key]
        pending[state]=(email,verifier,binding,time.monotonic()+600,cfg,thread,new_case)
    response.set_cookie("lina_gmail",binding,max_age=600,httponly=True,samesite="lax",path="/api/gmail/callback")
    return {"url":"https://accounts.google.com/o/oauth2/v2/auth?"+urlencode({
        "client_id":cfg["client_id"],"redirect_uri":CALLBACK,"response_type":"code",
        "scope":SCOPE,"state":state,"code_challenge":challenge,"code_challenge_method":"S256",
        "access_type":"online","prompt":"select_account consent","include_granted_scopes":"false"})}


def exchange(code,verifier,cfg):
    with httpx.Client(timeout=20,trust_env=False,follow_redirects=False) as client:
        token=client.post("https://oauth2.googleapis.com/token",data={
            **cfg,"code":code,"code_verifier":verifier,"redirect_uri":CALLBACK,
            "grant_type":"authorization_code"}).raise_for_status().json()
        if token.get("scope","").split()!=[SCOPE] or token["token_type"].lower()!="bearer":
            raise ValueError
        profile=client.get(BASE+"/profile",headers={"Authorization":"Bearer "+token["access_token"]}).raise_for_status().json()
        return {"account":profile["emailAddress"],"token":token["access_token"],
                "expires":time.monotonic()+min(3600,int(token["expires_in"]))-30}


@router.get("/callback")
def callback(request:Request,state:str="",code:str=""):
    with lock:
        item=pending.get(state)
    if not item or item[3]<time.monotonic() or not secrets.compare_digest(
            item[2].encode(),request.cookies.get("lina_gmail","").encode()):
        raise HTTPException(400,"Vuelve a conectar Gmail desde tu sesión de Lina.")
    email,verifier,_,_,cfg,thread,new_case=item
    result="error"
    try:
        if code:
            grant=exchange(code,verifier,cfg)
            with lock:
                if pending.pop(state,None) is item and item[3]>time.monotonic():
                    grant["threads"]={thread:object()} if thread else {}
                    sessions[email]=grant
                    result="ok"
    except (httpx.HTTPError,ValueError,KeyError,TypeError):
        pass
    finally:
        with lock:
            pending.pop(state,None)
    params={"gmail":result}
    if thread:
        params["actuacion"]="" if new_case else thread
        if new_case:
            params["nuevo"]=thread
    response=RedirectResponse("/caso?"+urlencode(params),status_code=303)
    response.delete_cookie("lina_gmail",path="/api/gmail/callback")
    return response
