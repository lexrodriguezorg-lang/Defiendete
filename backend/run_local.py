"""Punto de entrada del piloto. Una instancia de FastAPI sirve también el build de React."""
import os
import sys
import time
import socket
import subprocess
import webbrowser
import secrets
import shutil
import threading
from pathlib import Path
from status_lina import record

import httpx
import psutil
import uvicorn
from cryptography.fernet import Fernet

ROOT=Path(__file__).resolve().parents[1]
DATA=Path(os.environ.get("DEF_LINA_HOME",Path(os.getenv("LOCALAPPDATA",Path.home()))/"Defiendete"/"Lina02"))
OLLAMA="http://127.0.0.1:11434"
PORT=8010
URL=f"http://127.0.0.1:{PORT}"
OWN=None

def keys():
    DATA.mkdir(parents=True,exist_ok=True,mode=0o700)
    file=DATA/"local.key"
    if not file.exists():
        if (DATA/"workspace.sqlite3").exists():
            raise RuntimeError("Falta local.key. Restaura la clave antes de continuar.")
        with file.open("xb") as f:
            f.write(Fernet.generate_key()+b"\n"+secrets.token_hex(40).encode())
        file.chmod(0o600)
    data,session=file.read_text().splitlines()
    Fernet(data)
    configure(data,session)

def configure(data,session):
    os.environ.update(DEF_DATA_DIR=str(DATA),DEF_DATA_KEY=data,SECRET_KEY=session,
        LINA_LOG=str(DATA/"metricas.log"),APP_ENV="local",DEBUG="false",LLM_PROVIDER="ollama",
        OLLAMA_MODEL="lina",OLLAMA_BASE_URL=OLLAMA,EMBEDDING_PROVIDER="local",
        QDRANT_HOST="127.0.0.1",QDRANT_PORT="6333",DEF_VERIFIED_LAWYERS="",
        HF_HUB_OFFLINE="1",TRANSFORMERS_OFFLINE="1",OLLAMA_NO_CLOUD="1",
        OLLAMA_HOST="127.0.0.1:11434")
    if Path(r"D:\InteligenciaArtificial\Modelos").is_dir():
        os.environ["OLLAMA_MODELS"]=r"D:\InteligenciaArtificial\Modelos"

def up(port):
    try:
        with socket.create_connection(("127.0.0.1",port),.4):return True
    except OSError:return False

def local_model(c):
    global OWN
    if not up(11434):
        path=shutil.which("ollama") or str(Path(os.environ.get("LOCALAPPDATA",""))/"Programs"/"Ollama"/"ollama.exe")
        if not Path(path).is_file(): raise RuntimeError("No se encontró Ollama en Windows.")
        OWN=subprocess.Popen([path,"serve"],cwd=DATA,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,
                             creationflags=getattr(subprocess,"CREATE_NO_WINDOW",0))
        for _ in range(80):
            if up(11434): break
            if OWN.poll() is not None: break
            time.sleep(.25)
        if not up(11434): raise RuntimeError("No se pudo iniciar Ollama.")
    else:
        print("Ollama ya estaba abierto. Se conserva su configuración.")
    if os.name=="nt":
        listeners=[x for x in psutil.net_connections("tcp") if x.status=="LISTEN" and x.laddr.port==11434]
        if not listeners or any(x.laddr.ip not in {"127.0.0.1","::1"} for x in listeners):
            raise RuntimeError("No pude confirmar que Ollama escuche solo en el equipo. Revisa su configuración.")
    models=c.get(OLLAMA+"/api/tags").raise_for_status().json()["models"]
    if not any(m.get("name") in {"lina:latest","lina"} for m in models):
        raise RuntimeError("Ollama no encuentra lina:latest en el directorio activo. No se instaló otro modelo.")
    info=c.post(OLLAMA+"/api/show",json={"model":"lina"}).raise_for_status().json()
    if info.get("remote_model") or info.get("remote_host"): raise RuntimeError("El modelo no es local.")
    if info.get("details",{}).get("family")!="gemma3" or not info.get("system","").strip():
        raise RuntimeError("Revisa lina con ollama show. Se esperaba Gemma 3 con instrucciones propias. No se cambió el modelo.")
    print("Lina disponible en este equipo.")

def stop():
    if OWN and OWN.poll() is None:
        try:
            children=psutil.Process(OWN.pid).children(recursive=True)
            OWN.terminate()
            for child in children:
                try:child.terminate()
                except psutil.Error:pass
            OWN.wait(6)
        except (OSError,psutil.Error,subprocess.TimeoutExpired):pass

def open_tab():
    for _ in range(70):
        if up(PORT):
            try:
                with httpx.Client(timeout=1,trust_env=False) as c:
                    if c.get(URL+"/health").json().get("service")=="defiendete-lina-local":
                        webbrowser.open(URL+"/")
                        return
            except Exception:pass
        time.sleep(.15)

def start():
    os.environ["LINA_REPORT"]=str(ROOT/"ESTADO-LINA.txt")
    os.chdir(ROOT/"backend")
    test="--test" in sys.argv
    web=os.getenv("DEF_WEB","").lower()
    if web in ("1","movil"):
        os.environ["LINA_PILOTO"]="1"
    if not test and os.getenv("LINA_PILOTO")=="1":
        global DATA
        import tempfile
        from piloto import serve, serve_pc
        with tempfile.TemporaryDirectory() as temp:
            DATA=Path(temp)
            configure(Fernet.generate_key().decode(),secrets.token_hex(40))
            os.environ.update(LINA_LOG="",LINA_REPORT="",DEF_LINA_HOME=temp,
                              LINA_DOCTRINA=str(DATA/"sin-doctrina"),QDRANT_COLLECTION="corpus_legal")
            try:
                with httpx.Client(timeout=8,trust_env=False) as c:
                    local_model(c)
                print("Preparando el acceso de invitados…")
                if web=="1":
                    serve_pc()
                else:
                    serve(temp,web=web=="movil")
            finally:
                stop()
        return
    with httpx.Client(timeout=8,trust_env=False) as c:
        if not test and up(PORT):
            try:
                status=c.get(URL+"/health").json()
                if status.get("service")=="defiendete-lina-local" and status.get("version")=="20":
                    webbrowser.open(URL+"/");return
            except Exception:pass
            raise RuntimeError("8010 ocupado. Cierra solo el backend anterior de Defiéndete y vuelve a abrir INICIAR.")
        if not test and not (ROOT/"frontend/dist/index.html").is_file():
            raise RuntimeError("Falta compilar la interfaz. Usa el paquete Windows completo.")
        record("Inicio en curso")
        keys()
        local_model(c)
    record("Modelo lina disponible. Falta completar una consulta.")
    from rag.lina import locate
    try:
        path=locate()
        print("Biblioteca candidata:",path.name if path else "sin archivo local. Se comprobará Qdrant al consultar.")
    except ValueError:print("Varias bibliotecas. No se seleccionó una automáticamente.")
    if test:
        import tempfile
        import validacion_lina
        with tempfile.TemporaryDirectory() as temp:
            os.environ.update(LINA_VALIDATION="1",DEF_DATA_DIR=temp,DEF_DATA_KEY=Fernet.generate_key().decode(),SECRET_KEY=secrets.token_hex(32))
            informe=validacion_lina.run()
            record("Prueba ejecutada. Revisar el informe local de Defiendete 20.", source=informe)
        return
    print("Abre",URL+"/","· para detener, pulsa Ctrl+C aquí.")
    threading.Thread(target=open_tab,daemon=True).start()
    uvicorn.run("main:app",host="127.0.0.1",port=PORT,access_log=False,proxy_headers=False,log_level="warning")

if __name__=="__main__":
    try:start()
    except KeyboardInterrupt:pass
    except Exception as e:
        detail=str(e) if isinstance(e,RuntimeError) else type(e).__name__
        record("No se pudo iniciar o completar la prueba",result=detail)
        print("Error:",detail)
        sys.exit(1)
    finally:stop()
