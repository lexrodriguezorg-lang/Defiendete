"""Acceso temporal al chat de Defiéndete. Nunca publica la aplicación personal."""
import asyncio
import hashlib
import json
import os
import queue
import re
import secrets
import socket
import subprocess
import threading
import time
import webbrowser
from pathlib import Path
from contextlib import aclosing

import httpx
import uvicorn
from fastapi import FastAPI, Depends, HTTPException, Request
from fastapi.responses import HTMLResponse, JSONResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

DIST = Path(__file__).resolve().parents[1] / "frontend/dist"


class Invite(BaseModel):
    code: str = Field(pattern=r"^[A-Za-z0-9_-]{43}$")


PORTAL = "https://defiendete-tau.vercel.app"
PC = "http://127.0.0.1:8010"


def invitation(origin,code):
    if origin == PC:
        name = "pc"
    elif re.fullmatch(r"https://[a-z0-9-]{1,63}\.trycloudflare\.com",origin):
        name = origin.split("//")[1].split(".")[0]
    else:
        raise ValueError("Destino de prueba desconocido")
    return f"{PORTAL}/#prueba={name}.{code}"


def create_app(origin, code, dist=DIST, *, web=False):
    from api.routes import workspace, chat, consulta
    app = FastAPI(openapi_url=None, docs_url=None, redoc_url=None)
    sessions = {}
    expires = time.monotonic()+8*3600
    waiting = set()
    gate = asyncio.Lock()
    issued = 0
    ratings = {}
    completed = set()
    page = (dist/"index.html").read_text(encoding="utf8").replace(
        "<head>", '<head><meta name="lina-piloto" content="1">', 1)
    if 'name="lina-piloto"' not in page:
        raise RuntimeError("No se pudo preparar la página del piloto.")
    app.mount("/assets", StaticFiles(directory=dist/"assets"), name="assets")

    @app.middleware("http")
    async def protect(request: Request, call_next):
        h = request.headers
        if web and request.url.path.startswith("/api/"):
            if h.get("host") != origin.split("//")[1] or h.get("origin") != PORTAL:
                return JSONResponse({},403)
            if request.method == "OPTIONS":
                return JSONResponse({},headers={
                    "Access-Control-Allow-Origin":PORTAL,
                    "Access-Control-Allow-Methods":"GET, POST, PUT, DELETE",
                    "Access-Control-Allow-Headers":"authorization, content-type",
                    "Vary":"Origin", "Access-Control-Max-Age":"300"})
            if time.monotonic()>expires:
                return JSONResponse({"detail":"Sesión vencida. Vuelve a abrir el conector."},
                    401,headers={"Access-Control-Allow-Origin":PORTAL,"Cache-Control":"no-store"})
        elif web:
            if h.get("host") != origin.split("//")[1] or request.method!="GET" or request.url.path not in ("/","/caso"):
                return JSONResponse({},404)
            return HTMLResponse('<!doctype html><meta charset="utf-8"><title>Defiéndete</title><h1>Conector de prueba activo</h1><p>Abre la invitación que generó Defiéndete en el equipo.</p>',headers={"Cache-Control":"no-store","Content-Security-Policy":"default-src 'none'; frame-ancestors 'none'"})
        else:
            if h.get("host") != origin.split("//")[1] or h.get("origin", origin) != origin:
                return JSONResponse({}, 403)
            if request.method not in ("HEAD","GET") and h.get("origin") != origin:
                return JSONResponse({},403)
        if request.method in ("POST","PUT"):
            if h.get("content-type","").split(";")[0] != "application/json":
                return JSONResponse({}, 403)
            # Cloudflare puede reenviar por bloques sin Content-Length.
            total = 0
            chunks = []
            async for chunk in request.stream():
                total += len(chunk)
                if total > 65536:
                    return JSONResponse({"detail":"Tamaño no admitido."},413)
                chunks.append(chunk)
            # BaseHTTPMiddleware reutiliza el cuerpo en caché en call_next.
            request._body = b"".join(chunks)
        response = await call_next(request)
        if web:
            response.headers.update({"Access-Control-Allow-Origin": PORTAL, "Vary":"Origin"})
        response.headers.update({
            "Cache-Control":"private, no-store, no-transform",
            "Referrer-Policy":"no-referrer", "X-Robots-Tag":"noindex, nofollow",
            "X-Content-Type-Options":"nosniff",
            "Content-Security-Policy":"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'none'"})
        return response

    @app.get("/dashboard/usuario")
    @app.get("/")
    @app.get("/caso")
    async def home():
        return HTMLResponse(page)

    @app.post("/api/auth/invitacion")
    async def join(body: Invite):
        nonlocal issued
        if not secrets.compare_digest(body.code,code):
            raise HTTPException(403,"El enlace no corresponde a esta prueba.")
        if issued >= 10:
            raise HTTPException(429,"Se agotaron los diez accesos de esta prueba.")
        issued += 1
        token = secrets.token_urlsafe(32)
        # El modo web solo se ejecuta en la base temporal. No emite JWT ni admite cuentas reales.
        user = consulta.visitor()
        if web:
            user = dict(nombre="Sesión de prueba",role="ciudadano",guest=False,
                        email=secrets.token_hex(16)+"@piloto.invalid")
        sessions["Bearer "+token] = dict(user=user, turns=0, writes=0)
        return dict(user=user,access_token=token)

    async def guest(request: Request):
        data = sessions.get(request.headers.get("authorization"))
        if not data:
            raise HTTPException(401,"La sesión terminó. Abre la invitación original.")
        if request.method == "PUT":
            data["writes"] += 1
            if data["writes"] > 100:
                raise HTTPException(429,"Límite de cambios alcanzado.")
        return data

    @app.post("/api/auth/continuar")
    async def continue_case(body: consulta.Access, request: Request, data=Depends(guest)):
        if web:
            raise HTTPException(403,"La prueba no necesita credenciales.")
        data["attempts"]=data.get("attempts",0)+1
        if data["attempts"]>6:
            raise HTTPException(429,"Demasiados intentos de acceso.")
        if data["user"]["email"] in waiting:
            raise HTTPException(409,"Espera a que termine la respuesta.")
        result=await consulta.access(body,data["user"])
        sessions.pop(request.headers["authorization"],None)
        token=secrets.token_urlsafe(32)
        data["user"]=result["user"]
        sessions["Bearer "+token]=data
        return {**result,"access_token":token}

    @app.delete("/api/auth/salir")
    async def leave(request: Request, data=Depends(guest)):
        sessions.pop(request.headers["authorization"],None)
        return {"ok":True}

    @app.get("/api/auth/me")
    async def me(data=Depends(guest)):
        return data["user"]

    @app.get("/api/workspace")
    def get_cases(data=Depends(guest)):
        return workspace.read_workspace(user=data["user"])

    @app.put("/api/workspace")
    def put_cases(body: workspace.Workspace, data=Depends(guest)):
        return workspace.save_workspace(body,data["user"])

    @app.get("/api/chat/lina")
    def history(thread: str, data=Depends(guest)):
        return chat.history(thread,data["user"]["email"])

    @app.put("/api/chat/valoracion")
    async def evaluate(body: chat.Evaluation, data=Depends(guest)):
        owner = data["user"]["email"]
        if data["user"].get("guest"):
            raise HTTPException(403,"Entra a tu cuenta.")
        result = chat.evaluate(body,owner)
        ratings[owner,body.thread,str(body.request)] = result
        print("Valoraciones de cierre · claros",sum(v.get("useful") is True for v in ratings.values()),
              "· por aclarar",sum(v.get("useful") is False for v in ratings.values()),
              "· interés en apoyo",sum(bool(v.get("interested")) for v in ratings.values()))
        return result

    @app.post("/api/chat/lina")
    async def ask(turn: chat.Turn, data=Depends(guest)):
        owner = data["user"]["email"]
        if turn.gmail or turn.gmail_account is not None or turn.document:
            raise HTTPException(403,"Piloto de texto sin Gmail ni adjuntos.")
        if owner in waiting:
            raise HTTPException(409,"Ya hay una pregunta en curso.")
        if data["turns"] >= 30:
            raise HTTPException(429,"Completaste los 30 mensajes del piloto.")
        result = await chat.converse(turn,owner)
        data["turns"] += 1
        waiting.add(owner)

        async def stream():
            try:
                if gate.locked():
                    yield chat.event(progress="Tu pregunta está en cola. Mantén esta pestaña abierta.")
                async with gate:
                    yield chat.event(progress="Revisando tu consulta…")
                    async with aclosing(result.body_iterator) as events:
                        async for event in events:
                            state = json.loads(event)
                            if state.get("done") and state.get("route"):
                                completed.add((owner,turn.thread))
                                print("Consultas con próximos pasos",len(completed))
                            yield event
            finally:
                waiting.discard(owner)
                chat.busy.discard((owner,turn.thread))

        return StreamingResponse(stream(),media_type="application/x-ndjson")

    return app


def binary(folder):
    name = "cloudflared-windows-amd64.exe"
    with httpx.Client(timeout=60,trust_env=False,follow_redirects=True) as client:
        release = client.get("https://api.github.com/repos/cloudflare/cloudflared/releases/latest").raise_for_status().json()
        asset = next(a for a in release["assets"] if a["name"]==name)
        digest = asset.get("digest") or ""
        url = asset["browser_download_url"]
        if not re.fullmatch("sha256:[a-f0-9]{64}",digest) or not url.startswith(
                "https://github.com/cloudflare/cloudflared/releases/download/"):
            raise RuntimeError("No se pudo verificar la publicación de Cloudflare.")
        folder.mkdir(exist_ok=True,parents=True)
        path = folder/(digest[7:]+".exe")
        if not path.exists():
            print("Descargando cloudflared portátil desde Cloudflare en GitHub…")
            data = client.get(url).raise_for_status().content
            if "sha256:"+hashlib.sha256(data).hexdigest()!=digest:
                raise RuntimeError("Descarga de Cloudflare no válida.")
            with path.open("xb") as out:
                out.write(data)
        if "sha256:"+hashlib.sha256(path.read_bytes()).hexdigest()!=digest:
            raise RuntimeError("Verificación de cloudflared fallida.")
        return path


def open_portal(origin,code):
    url=invitation(origin,code)
    print("\nAbriendo Defiéndete. Sesión temporal para pruebas sin datos personales.")
    if origin!=PC:
        print("Acceso móvil temporal por Cloudflare. Solo comparte esta invitación con personas de confianza.")
    print("Abre el enlace completo si no aparece la página. Ctrl+C para detener.\n"+url,flush=True)
    webbrowser.open(url)


def serve_pc():
    code=secrets.token_urlsafe(32)
    app=create_app(PC,code,web=True)
    def ready():
        with httpx.Client(timeout=1,trust_env=False) as c:
            for _ in range(70):
                try:
                    if "Conector de prueba activo" in c.get(PC+"/").text:
                        open_portal(PC,code)
                        return
                except httpx.HTTPError:
                    pass
                time.sleep(.15)
    threading.Thread(target=ready,daemon=True).start()
    uvicorn.run(app,host="127.0.0.1",port=8010,proxy_headers=False,access_log=False,
        log_level="warning",limit_concurrency=48,timeout_graceful_shutdown=5)


def serve(folder, *, web=False):
    executable = binary(Path(os.environ["LOCALAPPDATA"])/"Defiendete"/"Tunel")
    with socket.socket() as sock:
        sock.bind(("127.0.0.1",0))
        port = sock.getsockname()[1]
        env = {k:v for k,v in os.environ.items() if k.upper() in {
            "SYSTEMROOT","WINDIR","TEMP","TMP","PATH","PROGRAMDATA"}}
        env.update(USERPROFILE=folder,HOME=folder)
        proc = subprocess.Popen([str(executable),"tunnel","--no-autoupdate","--url",
            f"http://127.0.0.1:{port}"],cwd=folder,env=env,stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,text=True,encoding="utf8",errors="replace")
        try:
            urls = queue.Queue()
            def watch():
                for line in proc.stdout:
                    match = re.search(r"https://[a-z0-9-]+\.trycloudflare\.com\b",line)
                    if match:
                        urls.put(match.group())
                urls.put(None)
            threading.Thread(target=watch,daemon=True).start()
            try:
                origin = urls.get(timeout=50)
            except queue.Empty:
                origin = None
            if not origin:
                raise RuntimeError("Cloudflare no abrió el túnel. Verifica la conexión y vuelve a iniciar.")
            code = secrets.token_urlsafe(32)
            app = create_app(origin,code,web=web)
            server = uvicorn.Server(uvicorn.Config(app,proxy_headers=False,access_log=False,
                log_level="warning",limit_concurrency=48,timeout_graceful_shutdown=5))

            def check():
                with httpx.Client(timeout=5,trust_env=False) as client:
                    for _ in range(24):
                        if proc.poll() is not None or server.should_exit:
                            break
                        try:
                            r = client.get(origin+"/caso")
                            if web and r.status_code==200 and "Conector de prueba activo" in r.text:
                                open_portal(origin,code)
                                proc.wait()
                                break
                            if r.status_code==200 and 'name="lina-piloto"' in r.text:
                                print("\nENLACE PARA COMPARTIR (incluye todo después de #)\n"+
                                      origin+"/caso#invitar="+code+
                                      "\n10 accesos · solo casos ficticios · Ctrl+C para cerrar.\n",flush=True)
                                proc.wait()
                                break
                        except httpx.HTTPError:
                            pass
                        time.sleep(2)
                    else:
                        print("No se verificó la página pública. Revisa la red y vuelve a intentar.")
                server.should_exit = True
            threading.Thread(target=check,daemon=True).start()
            server.run(sockets=[sock])
        finally:
            if proc.poll() is None:
                proc.terminate()
                proc.wait(timeout=10)
