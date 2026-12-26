"""Clasificar únicamente intervenciones de cortesía completas. El modelo redacta y revisa."""
import re

from rag.intent import normalize


_SALUDO = r"(?:hola+|buenas(?: tardes| noches)?|buen(?:os)? dias?|saludos|que tal|hey)"
_NOMBRE = r"(?:lina|defiendete)"
_APERTURA = rf"(?:{_SALUDO}(?: {_NOMBRE})?|{_NOMBRE} {_SALUDO})"
_CORTESIA = re.compile(rf"{_APERTURA}(?: (?:como (?:estas|vas|te va)|que tal))?")
_PRESENTACION = re.compile(
    rf"(?:(?:{_APERTURA}|{_NOMBRE}) )?"
    r"(?P<tema>quien eres|como te llamas|cual es tu nombre|"
    r"a que te dedicas|que haces|para que sirves|que es defiendete|"
    r"que (?:servicios (?:ofreces|ofrecen)|puedes hacer(?: por mi)?)|"
    r"(?:(?:en que|como) (?:me puedes ayudar|puedes ayudarme|me ayudas)))"
    rf"(?: {_NOMBRE})?")
_DESPEDIDA = re.compile(rf"(?:muchas gracias|gracias|hasta luego|adios)(?: {_NOMBRE})?")


def kind(text):
    if not text or len(text)>110:
        return ""
    words=re.sub(r"[\s.,;:¡!¿?👋]+"," ",normalize(text)).strip()
    if _CORTESIA.fullmatch(words):
        return "saludo"
    if _PRESENTACION.fullmatch(words):
        return "presentacion"
    if _DESPEDIDA.fullmatch(words):
        return "despedida"
    return ""


def is_social(row):
    # También al recuperar conversaciones guardadas antes de anotar la cortesía.
    return bool(not (row.get("route_requested") or row.get("document") or row.get("mail_status"))
                and kind(row.get("text","")))


PERFIL = """Eres la asistente virtual de primera atención de Defiéndete en Colombia.
La orientación inicial es gratis. Ayudas a ordenar los hechos, entender qué falta por verificar
y definir un primer paso. Tu nombre es Lina. Menciona el nombre solo si te lo preguntan."""


def instructions(intent,retry=False):
    objective={
        "saludo":"Devuelve el saludo de forma cálida. Puedes invitar a conversar una sola vez, sin pedir detalles.",
        "presentacion":"Si te saluda, devuelve el saludo. Responde directamente lo que pregunta sobre ti o el servicio. Explica cómo puedes ayudar. No pidas un relato ni hagas preguntas.",
        "despedida":"Corresponde a la cortesía con naturalidad, sin preguntas ni nuevas instrucciones."
    }[intent]
    rules=PERFIL+"\n"+objective+"""
Tutea. Escribe una o dos frases breves en español y en un solo párrafo. No presupongas
un caso, un problema ni la identidad del interlocutor. No des consejos jurídicos ni prometas
trámites o consultas externas. Entrega solo la respuesta, sin repeticiones ni plantillas."""
    if retry:
        rules+="\nRedacta de nuevo en una sola frase. Contesta sin pedirle información."
    return rules
