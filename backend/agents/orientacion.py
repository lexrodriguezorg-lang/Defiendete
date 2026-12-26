"""Cierre de primera atención. El catálogo define servicios, nunca precios."""
import json
from agents.assistant import check, Unsupported
from agents.catalogo import CATALOGO, TARIFAS_COP

FIELDS={"situacion":"Lo que entendí","pendiente":"Qué falta confirmar",
        "paso":"Qué puedes hacer ahora","soportes":"Qué conviene reunir"}

def schema():
    return {"type":"object","additionalProperties":False,
            "required":[*FIELDS,"servicio"],
            "properties":{**{k:{"type":"string","minLength":1,"maxLength":750} for k in FIELDS},
                          "servicio":{"type":"string","enum":["ninguno",*CATALOGO]}}}

def instruction():
    return """Prepara un cierre de primera atención gratuita, incluso si la orientación solo puede ser provisional.
En situacion resume la necesidad y separa el relato de lo acreditado. No inventes hechos ni normas.
En pendiente señala la incertidumbre que cambia la decisión. En paso ofrece una acción viable que la persona
pueda hacer por su cuenta, ante quién y con qué propósito. Si existe una urgencia sustentada, priorízala.
En soportes indica solo lo pertinente y distingue lo ya aportado. No repitas interrogatorios.
Si usas fuentes, cita su número entre corchetes. No atribuyas a doctrina fuerza de ley.
Elige ninguno por defecto. Elige un único servicio solo si hay una necesidad concreta adicional,
proporcional a la situación. No menciones tarifas, ventas ni contratación en el texto.
Catálogo autorizado de posibles apoyos: """+json.dumps(CATALOGO,ensure_ascii=False)

def parse(raw,hits):
    try:
        data=json.loads(raw)
        if not isinstance(data,dict) or set(data)!={*FIELDS,"servicio"}:
            raise Unsupported
        code=data["servicio"]
        if code!="ninguno" and code not in CATALOGO:
            raise Unsupported
        sections=[]
        for field,title in FIELDS.items():
            value=data[field]
            if not isinstance(value,str) or not value.strip() or len(value)>750:
                raise Unsupported
            check(value,len(hits))
            sections.append("**"+title+"**\n"+value.strip())
        service=None
        if code!="ninguno":
            name,deliverable=CATALOGO[code]
            service={"code":code,"name":name,"deliverable":deliverable}
            price=TARIFAS_COP.get(code)
            if type(price) is int and price>=0:
                service["price_cop"]=price
        return "\n\n".join(sections),service
    except (TypeError,ValueError,KeyError) as exc:
        raise Unsupported from exc
