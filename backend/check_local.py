"""Prueba real con Ollama y la API autenticada, en una base temporal."""
import os, tempfile, uuid, json
from cryptography.fernet import Fernet

report={}

def run():
    from fastapi.testclient import TestClient
    from main import app
    with TestClient(app,base_url="http://127.0.0.1:8010") as c:
        auth=c.post("/api/auth/register",json={"nombre":"Prueba","role":"ciudadano","email":"piloto@example.org","password":uuid.uuid4().hex})
        auth.raise_for_status()
        h={"Authorization":"Bearer "+auth.json()["access_token"]}
        intro="Hola Lina. a qué te dedicas?"
        cases=[{"id":"intro","title":intro},{"id":"civil","title":"Cobro ejecutivo"},{"id":"penal","title":"Posible noticia criminal"}]
        c.put("/api/workspace",headers=h,json={"processes":cases}).raise_for_status()
        r=c.post("/api/chat/lina",headers=h,json={"thread":"intro","text":intro,"request":str(uuid.uuid4()),"revision":0})
        r.raise_for_status()
        frames=[json.loads(x) for x in r.text.splitlines()]
        if not frames or not frames[-1].get("done") or frames[0].get("source") or frames[-1].get("hits"):
            raise RuntimeError("Presentación incompleta o con búsqueda jurídica inesperada.")
        answer="".join(f.get("delta","") for f in frames)
        if not answer.strip() or any(x in answer.lower() for x in ["bicentenario","decreto","comisión de honor"]):
            raise RuntimeError("Revisar la presentación de Lina.")
        print("Presentación sin búsqueda jurídica. Revisa su respuesta:",answer,flush=True)
        code="CEDRO-"+uuid.uuid4().hex[:6].upper()
        for n,q in enumerate([f"Un fondo de empleados me reclama una deuda. Mi clave ficticia es {code}. ¿Qué documento debería buscar primero?",
                              "¿Qué clave ficticia te di? Respóndeme solo con ella."]):
            r=c.post("/api/chat/lina",headers=h,json={"thread":"civil","text":q,"request":str(uuid.uuid4()),"revision":n})
            r.raise_for_status()
            frames=[json.loads(x) for x in r.text.splitlines()]
            if not frames[-1].get("done"): raise RuntimeError(frames[-1].get("error","Corte de respuesta"))
            answer="".join(f.get("delta","") for f in frames)
            if n==0: report.update(source=frames[0]["source"],source_count=len(frames[-1].get("hits",[])))
            print("Turno",n+1,frames[0]["source"],"bloques",len(frames)-2,flush=True)
            if n and code.lower() not in answer.lower(): raise RuntimeError("Lina no recuperó la clave")
        for key,size in [("civil",2),("penal",0),("intro",1)]:
            if len(c.get("/api/chat/lina",params={"thread":key},headers=h).json()["turns"])!=size: raise RuntimeError("Historial no válido")
        print("OK. Generación, memoria inmediata y separación entre dos actuaciones.")
if __name__=="__main__":
    with tempfile.TemporaryDirectory() as root:
        os.environ.update(DEF_DATA_DIR=root,DEF_DATA_KEY=Fernet.generate_key().decode(),SECRET_KEY=uuid.uuid4().hex*2)
        run()
