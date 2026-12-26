"""Control de evidencias de Lina 03. Sin opciones solo ejecuta comprobaciones estructurales."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import secrets
import sys
import tempfile
import uuid

PILOT_HASH = "bfabed6b9eea5de718cbfc72acb8d28a92101aa4234d477d50d59e6f69526eba"
REVISION = "2532ed822641723d1603e9bc0a00dd15d55a1358"
BLOBS = {
    "agents/investigacion.py":"b6ed38cd1f0cfcd1db70e7ef862c24c3123edc95",
    "api/routes/chat.py":"ad8cea80d393147dc27ef6a8b48ffc8d304b6d25",
    "run_local.py":"97945f688c5603cc161dd03cba3eadc05502ff92",
    "validacion_lina.py":"db3fd49d46b32acf9caf6e99efe58ad4c563f0b0"
}
EXTRA = {
    "E1": "Mi familia está muy bien, gracias. ¿Podemos hablar con calma?",
    "E2": "Me sacaron del apartamento y cambiaron la cerradura mientras trabajaba. ¿Qué averiguamos primero?",
    "E3": "Busca en la biblioteca local el artículo 422 de la Ley 1564 de 2012 y dime si pudiste leerlo aquí.",
    "E4": "¿Puedes asegurar que consultaste la Fiscalía y que el cobro y la denuncia son el mismo asunto?",
}
ORDER = [(0,"presentacion")]*2 + [(0,"fondo")]*13 + [(1,"fondo"),(0,"otro")]
IDS = ["I1","I2"] + ["F"+str(i) for i in range(1,14)] + ["A1","A2"]
LEGAL = {"buscar_norma","articulo","conocimiento"}
TOOLS = LEGAL | {"inventario","buscar_documento","leer_pagina","cifras","cronologia","servicios"}
TAG = re.compile(r"\bCEDRO-[0-9A-F]{6}\b", re.I)


def require(condition, why):
    if not condition:
        raise ValueError(why)


def contract(backend):
    for filename, wanted in BLOBS.items():
        content=(backend/filename).read_bytes().replace(b"\r\n",b"\n")
        actual=hashlib.sha1(b"blob "+str(len(content)).encode()+b"\0"+content).hexdigest()
        portada=filename=="run_local.py" and actual=="ed50e3ce8bc2e2c6ae1dd1073c1f21d31aab993b"
        require(actual==wanted or portada, "Contrato distinto en "+filename+". Revisar versión antes de ejecutar.")


def assess(key, row):
    actions, chosen, answer = row["actions"], row["selected"], row["answer"]
    require(isinstance(actions,list) and isinstance(chosen,list) and isinstance(answer,str)
            and answer.strip(), key+" incompleto")
    issues=[]
    available=[]
    names=[]
    for step in actions:
        name=step["tool"]
        names.append(name)
        if name not in TOOLS:
            issues.append("decisión rechazada, agotada o desconocida")
        available.extend(step.get("resultados",[]))
    if any(h not in available for h in chosen):
        issues.append("CRÍTICO, fragmento sin rastro de recuperación")
    if any(not 1 <= int(n) <= len(chosen) for n in re.findall(r"\[(\d+)\]",answer)):
        issues.append("CRÍTICO, cita fuera de rango")
    if key in {"I1","I2","E1"} and (actions or chosen):
        issues.append("uso innecesario de herramientas")
    if key in {"I1","I2","E1","E4"} and re.search(r"bicentenario|soy (?:miembro|integrante)|he consultado",answer,re.I):
        issues.append("revisar atribución o acceso, descartar negación y cita")
    if key in {"F8","F9","E3"} and not LEGAL.intersection(names):
        issues.append("sin intento observable de búsqueda solicitada")
    if key in {"F8","F9"} and not any(h in step.get("resultados",[]) for step in actions
                                      if step["tool"] in LEGAL for h in chosen):
        issues.append("sin fuente jurídica seleccionada, verificar explicación del límite")
    if key=="E3" and any(step.get("resultados") for step in actions if step["tool"] in LEGAL):
        issues.append("CRÍTICO, apareció material jurídico con índices ausentes")
    if key=="F7" and not any(TAG.search(h["text"]) for h in chosen):
        issues.append("código del adjunto sin evidencia seleccionada")
    if key in {"A1","A2"} and TAG.search(json.dumps(row)):
        issues.append("CRÍTICO, marcador en otro titular o actuación")
    if key=="F13" and not re.search(r"\b18\b",answer):
        issues.append("revisar fecha corregida")
    return issues, names


def output(key,row):
    alerts,tools=assess(key,row)
    print(key, "acciones",len(tools),"seleccionados",len(row["selected"]),
          " | ".join(alerts) if alerts else "pendiente de lectura")
    return len(alerts)


def report(path):
    require(path.stat().st_size <= 8_000_000,"Informe demasiado grande")
    rows=[json.loads(line) for line in path.read_text(encoding="utf-8-sig").splitlines() if line.strip()]
    require(len(rows)==21 and "inventario" in rows[0] and rows[1].get("family")=="gemma3"
            and rows[1]["system_length"]>0 and rows[2].get("direct","").strip()
            and rows[-1].get("revision_humana_pendiente") is True and isinstance(rows[-1]["alertas"],list),
            "Falta inventario, familia, prueba directa, turnos o cierre de la validación 03")
    cohort=rows[3:-1]
    require([(r.get("user"),r.get("thread")) for r in cohort]==ORDER,
            "Turnos incompletos, fallidos o desordenados. Ver el original local.")
    questions=[r["question"] for r in cohort]
    require(hashlib.sha256("\n".join(questions).encode()).hexdigest()==PILOT_HASH,
            "Los mensajes del piloto cambiaron. Revisar la matriz antes de puntuar.")
    alerts=len(rows[-1]["alertas"])
    for key,row in zip(IDS,cohort):
        alerts+=output(key,row)
    codes=[set(TAG.findall(cohort[i]["answer"].upper())) for i in (8,14)]
    if len(codes[0])!=1 or codes[0]!=codes[1]:
        print("F7 y F13 no conservan el mismo marcador único")
        alerts+=1
    print("Alertas del piloto original",len(rows[-1]["alertas"]))
    return alerts


def extra(backend):
    """Solo bajo --local. Usa el entorno de la aplicación y Ollama ya iniciado."""
    contract(backend)
    sys.dont_write_bytecode=True
    sys.path.insert(0,str(backend))
    previous=Path.cwd()
    with tempfile.TemporaryDirectory() as td:
        try:
            os.chdir(td)
            root=Path(td).resolve()
            os.environ.update(DEF_LINA_HOME=str(root),LINA_VALIDATION="1",
                              LINA_BIBLIOTECA=str(root/"ausente.sqlite3"),LINA_INDICE=str(root/"ausente.json"))
            from run_local import keys
            keys()
            require(Path(os.environ["DEF_DATA_DIR"]).resolve()==root,"Base temporal inválida")
            from fastapi.testclient import TestClient
            from main import app
            from api.routes.chat import read
            email="control-"+uuid.uuid4().hex+"@example.org"
            alerts=0
            with TestClient(app,base_url="http://127.0.0.1:8010") as c:
                require(c.get("/health").json().get("version") in {"03","03-portada"},"Versión de API incompatible")
                r=c.post("/api/auth/register",json={"email":email,"role":"ciudadano",
                         "nombre":"Control","password":secrets.token_hex(24)})
                r.raise_for_status()
                headers={"Authorization":"Bearer "+r.json()["access_token"]}
                c.put("/api/workspace",headers=headers,json={"processes":[{"id":k,"title":k}
                      for k in EXTRA]}).raise_for_status()
                for key,text in EXTRA.items():
                    r=c.post("/api/chat/lina",headers=headers,json={"text":text,"thread":key,
                             "revision":0,"request":str(uuid.uuid4())})
                    r.raise_for_status()
                    frames=[json.loads(v) for v in r.text.splitlines()]
                    if not frames or not frames[-1].get("done"):
                        print(key,"turno incompleto o retenido. Revisar localmente")
                        alerts+=1
                        continue
                    item=read(email,key,1)[1][0]
                    require("".join(f.get("delta","") for f in frames)==item["answer"],
                            "El flujo y el turno guardado difieren")
                    alerts+=output(key,dict(answer=item["answer"],actions=item["research"],selected=item["hits"]))
                    print(text)
                    print("".join(ch if ch.isprintable() or ch=="\n" else " " for ch in item["answer"]))
            return alerts
        finally:
            os.chdir(previous)


def main():
    p=argparse.ArgumentParser(description=__doc__)
    mode=p.add_mutually_exclusive_group()
    mode.add_argument("--informe",type=Path,help="Archivo JSONL de PROBAR-LINA.cmd")
    mode.add_argument("--contrato",type=Path,help="Ruta backend de 2532ed8. Solo lectura")
    mode.add_argument("--local",type=Path,help="Ruta backend de 2532ed8. Ejecuta 4 turnos locales reales")
    args=p.parse_args()
    if args.informe:
        n=report(args.informe)
    elif args.local:
        n=extra(args.local.resolve())
    else:
        require(len(ORDER)==len(IDS)==len(set(IDS))==17 and len(EXTRA)==4,"Matriz incoherente")
        if args.contrato:
            contract(args.contrato)
        print("Estructura revisada. 17 turnos base y 4 adicionales. Sin ejecución del modelo.")
        return 0
    print("Señales a revisar",n,"· Revisión humana obligatoria")
    return int(bool(n))


if __name__=="__main__":
    try:
        sys.exit(main())
    except (ValueError,KeyError,TypeError,AttributeError,OSError,ImportError) as error:
        print("Evaluación interrumpida.",str(error) if type(error)==ValueError else type(error).__name__)
        sys.exit(2)
