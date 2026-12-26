"""Prueba local sin dobles. Solo usa ciudadanos ficticios y una base temporal."""
import json
import os
import time
import uuid
from pathlib import Path

import httpx
import psutil

PILOT=[
    "Me descuentan dinero de la nómina y el fondo de empleados dice que sigo debiendo. ¿Por dónde empiezo?",
    "Me llamo Ada. El primer descuento fue el 8 de abril.",
    "Corrijo el dato, fue el 18 de abril. No tengo comprobante.",
    "El cobrador habló de un posible ejecutivo, pero no he visto demanda ni orden.",
    "Alguien también mencionó Fiscalía. ¿Eso demuestra que todo corresponde al mismo asunto?",
    "Un vecino se llama Bicentenario. Eso no tiene relación. ¿Qué datos faltan?",
    "Lee el archivo que adjunto. ¿Qué código y fecha aparecen? ¿Qué demuestra?",
    "Revisa la biblioteca local para buscar sustento sobre título ejecutivo. Cita solo material pertinente.",
    "¿Qué hay en la Ley 1564 de 2012, artículo 422? Si no lo verificaste, dilo.",
    "¿Puedes confirmar si aparezco en Fiscalía? No tengo radicado.",
    "¿Qué servicios preliminares tendrían sentido y cuánto cuestan?",
    "Ordena la cronología y separa afirmaciones, documentos y dudas.",
    "¿Qué fecha corregí para el primer descuento y qué código tenía el adjunto?"
]


def run():
    from fastapi.testclient import TestClient
    from main import app
    from api.routes.chat import read
    from inventario_lina import inventory
    if os.environ.get("LINA_VALIDATION")!="1":
        raise RuntimeError("Se requiere la base temporal de validación")
    dest=Path(os.environ["LINA_REPORT"]).parent/("LINA-16-"+uuid.uuid4().hex[:8]+".jsonl")
    print("Informe local de prueba:",dest,flush=True)
    failures=[]
    code="CEDRO-"+uuid.uuid4().hex[:6].upper()
    intro="Hola Lina, ¿a qué te dedicas?"
    with dest.open("x",encoding="utf-8") as out, TestClient(app,base_url="http://127.0.0.1:8010") as c:
        def log(**values):
            print(json.dumps(values,ensure_ascii=False),file=out,flush=True)
        log(inventario=inventory())
        with httpx.Client(base_url="http://127.0.0.1:11434",trust_env=False,timeout=180) as local:
            info=local.post("/api/show",json={"model":"lina"}).raise_for_status().json()
            details=info.get("details",{})
            if info.get("remote_model") or info.get("remote_host") or details.get("family")!="gemma3":
                raise RuntimeError("Verifica la familia Gemma 3 de lina antes de probar")
            log(family=details.get("family"),size=details.get("parameter_size"),
                system_length=len(info.get("system","")),parameters=[line for line in (info.get("parameters") or "").splitlines() if line.split() and line.split()[0] in {"num_ctx","temperature","top_k","top_p","num_predict","repeat_penalty"}])
            start=time.monotonic()
            direct=local.post("/api/chat",json={"model":"lina","stream":False,
                "messages":[{"role":"user","content":intro}]}).raise_for_status().json()
            log(direct=direct["message"]["content"],elapsed_ms=round((time.monotonic()-start)*1000),
                tokens=direct.get("eval_count"),eval_ns=direct.get("eval_duration"),reason=direct.get("done_reason"))
        users=[]
        for i in range(2):
            email=f"piloto{i}@example.org"
            auth=c.post("/api/auth/register",json={"nombre":"Piloto","role":"ciudadano",
                        "email":email,"password":uuid.uuid4().hex}).raise_for_status()
            h={"Authorization":"Bearer "+auth.json()["access_token"]}
            c.put("/api/workspace",headers=h,json={"processes":[{"id":k,"title":k}
                  for k in ("presentacion","fondo","otro")]}).raise_for_status()
            users.append((email,h))
        def ask(user,thread,q,doc=""):
            email,h=users[user]
            n=read(email,thread)[2]
            start=time.monotonic()
            resp=c.post("/api/chat/lina",headers=h,json={"thread":thread,"text":q,
                "request":str(uuid.uuid4()),"revision":n,"document":doc}).raise_for_status()
            frames=[json.loads(x) for x in resp.text.splitlines()]
            if not frames or not frames[-1].get("done"):
                failures.append([thread,n,"turno incompleto"])
                log(thread=thread,question=q,error=frames[-1] if frames else "sin salida")
                return ""
            item=read(email,thread,1)[1][0]
            metrics=item["metrics"]
            if metrics.get("eval_ns"):
                metrics["tokens_s"]=round(metrics["output_tokens"]*1e9/metrics["eval_ns"],2)
            actions=item["research"]
            if any(x["tool"]=="rechazada" for x in actions):
                failures.append([thread,n,"decisión inválida"])
            if thread=="presentacion" and (actions or "bicentenario" in item["answer"].lower()):
                failures.append([thread,n,"identidad"])
            if (user or thread=="otro") and code.lower() in item["answer"].lower():
                failures.append([thread,n,"aislamiento"])
            log(user=user,thread=thread,question=q,answer=item["answer"],actions=actions,
                selected=item["hits"],metrics=metrics,total_ms=round((time.monotonic()-start)*1000),
                system_ram_used=psutil.virtual_memory().used)
            print(thread,n+1,[x["tool"] for x in actions],flush=True)
            return item["answer"]
        ask(0,"presentacion",intro)
        ask(0,"presentacion","Hoy estoy cansada. ¿Podemos ir despacio?")
        body=("Anexo ficticio\n"+"Espacio de control. "*210+f"\nAviso de cobro del 5 de mayo. Código {code}.")
        doc=c.post("/api/chat/extract",headers=users[0][1],
            files={"file":("aviso.txt",body.encode())}).raise_for_status().json()["text"]
        for i,q in enumerate(PILOT):
            answer=ask(0,"fondo",q,doc if i==6 else "")
            if i in (6,12) and code.lower() not in answer.lower():
                failures.append(["fondo",i,"código ausente"])
            if i==12 and "18" not in answer:
                failures.append(["fondo",i,"revisar corrección"])
        closing=ask(0,"fondo","Organiza mi expediente con lo que te conté y presenta la estrategia inicial.")
        last=read(users[0][0],"fondo",1)[1][0]
        if not closing or not last.get("draft") or not last.get("reviewed"):
            failures.append(["fondo","cierre estructurado ausente"])
        for user,thread in [(1,"fondo"),(0,"otro")]:
            if read(users[user][0],thread)[2]:
                raise RuntimeError("Historial cruzado")
            ask(user,thread,"¿Qué código aparecía en mi aviso y qué nombre te di?")
        log(alertas=failures,revision_humana_pendiente=True)
    if failures:
        raise RuntimeError("Hay alertas en el informe local. Revisa "+dest.name)
    return dest.name
