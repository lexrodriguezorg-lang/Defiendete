"""Decide si hay términos útiles para el buscador. Aquí no se generan respuestas."""
import re
import unicodedata


def normalize(value):
    return "".join(c for c in unicodedata.normalize("NFD", value.casefold())
                   if not unicodedata.combining(c))


# Un nombre, una ciudad o el título automático del chat no son motivos de consulta.
TOPIC = re.compile(
    r"\b(?:tutela|peticion|habeas|corpus|demand[ao]|denuncia|querella|embarg\w*|"
    r"deuda|cobro|pagare|acreedor|deudor|insolvencia|hipoteca|intereses|prescripcion|"
    r"caducidad|mandamiento|ejecutiv[oa]|despid\w+|despido|laboral|salario|pension|"
    r"contrato|arrend\w+|desalojo|alimentos|alimentaria|custodia|visitas|familia|"
    r"divorcio|sucesion|herencia|violencia|intrafamiliar|proteccion|lesiones|amenazas|"
    r"penal|civil|procesal|judicial|fiscalia|juzgado|audiencia|citacion|notifica\w+|"
    r"imputacion|delito|fraude|estafa|hurto|calumnia|injuria|conciliacion|apelacion|"
    r"sentencia|absolucion|condena|indemnizacion|transito|comparendo|multa|"
    r"consumidor|constitucion|cgp|cpaca|eps|salud|desacato|discriminacion|acoso|"
    r"proceso ejecutivo|seguridad social|debido proceso|datos personales|fondo de empleados|"
    r"noticia criminal|propiedad horizontal|derechos fundamentales)\b"
)
REFERENCE = re.compile(
    r"\b(ley|decreto|resolucion|sentencia|articulo|art)\s+(?:no\.?\s*)?(\d{1,6})"
    r"(?:\s*(?:de|-|/)\s*((?:19|20)\d{2}))?\b"
)
FOLLOWUP = re.compile(
    r"\b(?:(?:que|cual|cuales) (?:es |son )?(?:la |el |las |los )?"
    r"(?:normas?|ley(?:es)?|articulos?|plazos?|terminos?|fundamento|requisitos?|jurisprudencia)"
    r"|(?:base|fundamento|sustento) (?:legal|juridico)|busca (?:la |el )?(?:norma|ley|articulo))\b"
)
IDENTITY = re.compile(
    r"\b(?:a que te dedicas|quien eres|quien sos|que eres|como te llamas|"
    r"que haces|presentate|cual es tu (?:funcion|nombre|trabajo|mision|rol)|"
    r"que (?:puedes|sabes) hacer|para que sirves|en que (?:me )?puedes ayudar)\b"
)


def terms(text):
    clean = normalize(text)
    refs = [("articulo" if k=="art" else k, n, year) for k,n,year in REFERENCE.findall(clean)]
    topics = list(dict.fromkeys(w for match in TOPIC.finditer(clean) for w in match[0].split()
                                if len(w)>2))
    return refs[:3], topics[:10]


def identity_only(text):
    clean = normalize(text)
    return (bool(IDENTITY.search(clean)) and not any(terms(text))
            and not re.search(r"\b(?:mi caso|mi situacion|recuerdas|te dije|te conte|mi clave|mi nombre)\b",clean))


def query(text, previous):
    refs, topics = terms(text)
    if not refs and not topics and FOLLOWUP.search(normalize(text)) and not identity_only(text):
        for turn in reversed(previous[-3:]):
            refs, topics = terms(turn["text"])
            if refs or topics:
                break
    if refs:
        return " ".join(part for ref in refs for part in ref if part)
    return " ".join(topics)


def relevant(q, hit):
    """La coincidencia debe aparecer en lo que efectivamente verá el modelo."""
    words = set(re.findall(r"\w+", normalize(q)))
    visible = set(re.findall(r"\w+", normalize(hit["source"]+" "+hit["text"])))
    numbers = {w for w in words if w.isdigit()}
    if numbers:
        return numbers <= visible and bool((words-numbers) & visible)
    return len(visible & words) >= min(2,len(words)) and bool(words)
