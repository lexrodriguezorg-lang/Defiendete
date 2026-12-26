"""Contratos de cortesía con transporte aislado. No sustituyen una prueba del modelo real."""
import json
import unittest
import uuid
from unittest.mock import patch

import httpx
from fastapi import HTTPException

from agents import assistant, contraste, cortesia, investigacion


def turn(text="Hola",**kw):
    from api.routes import chat
    return chat.Turn(text=text,thread="consulta",request=uuid.uuid4(),revision=kw.pop("revision",0),**kw)


def response(content):
    return httpx.Response(200,json={"model":"lina","done":True,"message":{"content":content}})


class Cortesia(unittest.IsolatedAsyncioTestCase):
    def test_solo_intervenciones_completas(self):
        for text in ("¡Hola!", "Buenas tardes, Lina", "Hola ¿Cómo estás?", "GRACIAS.",
                     "¿Quién eres?", "Hola, ¿en qué me puedes ayudar?", "¿A qué te dedicas?"):
            with self.subTest(text=text):
                self.assertTrue(cortesia.kind(text))
                self.assertTrue(cortesia.is_social(dict(text=text)))
                self.assertFalse(cortesia.is_social(dict(text=text,document="Una carta.")))
        for text in ("Hola, me cobraron de más.", "¿Qué haces si me despiden?", "No soy ese usuario.",
                     "¿En qué me puedes ayudar con mi multa?", "Hola. ¿Recuerdas lo anterior?",
                     "Hola, ¿en qué me puedes ayudar? Me llegó una carta.", "Hola, soy Ana."):
            with self.subTest(text=text):
                self.assertFalse(cortesia.kind(text))
                self.assertFalse(cortesia.is_social(dict(text=text,social=True)))

    async def test_alcance_incorrecto_del_modelo_no_oculta_el_relato(self):
        def mock(req):
            spec=json.loads(req.content)["format"]["properties"]
            if "accion" in spec:
                return response(json.dumps({"accion":"conversar"}))
            self.assertIn("tool",spec)
            return response(json.dumps(dict(tool="responder",query="")))
        async with httpx.AsyncClient(base_url="http://localhost",transport=httpx.MockTransport(mock)) as c:
            for message in (turn("Hola, tengo una multa."),turn("Hola",document="Aporto carta.")):
                stats={}
                prompt,*_=await investigacion.investigate(c,"Persona original",{},[],message,stats)
                self.assertNotIn("social",stats)
                self.assertIn("Persona original",prompt[0]["content"])
                self.assertIn(message.text,prompt[-1]["content"])

    async def test_social_no_se_convierte_en_cierre(self):
        from api.routes import chat
        rows=[dict(text="Hola",answer="",request="a"),dict(text="¿Qué hago?",route_requested=True,answer="",request="b")]
        with patch.object(chat,"read",return_value=({},rows,len(rows))),patch.object(chat,"endpoint",return_value=""):
            items=chat.history("consulta","usuario")["turns"]
            self.assertTrue(items[0]["social"])
            self.assertFalse(items[1]["social"])
            with self.assertRaises(HTTPException) as exc:
                await chat.converse(turn("Mis próximos pasos",route=True,revision=2),"usuario")
            self.assertEqual(exc.exception.status_code,422)
            self.assertNotIn(("usuario","consulta"),chat.busy)
            rows[0]["text"]="Necesito ayuda con una multa."
            try:
                await chat.converse(turn("Mis próximos pasos",route=True,revision=2),"usuario")
            finally:
                chat.busy.discard(("usuario","consulta"))

    def test_revision_especifica_y_controles(self):
        with self.assertRaises(assistant.Unsupported):
            contraste.social_review_request("Hola, ¿cómo me ayudas?","¿Qué pasó? ¿Qué ocurrió?")
        with self.assertRaises(assistant.Unsupported):
            contraste.social_review_request("Hola, firmé un contrato.","Te ayudo a entenderlo.")
        self.assertIn("Sin saludos",assistant.recovery_prompt([],turn("Necesito un acuerdo."),social=True)[0]["content"])

    async def saludo(self,review_results):
        from api.routes import chat
        requests=[]
        def transport(req):
            if req.url.path=="/api/show":
                return httpx.Response(200,json=dict(details=dict(family="gemma3"),system="Protocolo de entrevista"))
            if req.url.path=="/api/ps":
                return httpx.Response(200,json=dict(models=[]))
            data=json.loads(req.content)
            requests.append(data)
            self.assertNotIn("Protocolo de entrevista",str(data))
            self.assertNotIn("asunto anterior",str(data))
            if data["stream"]:
                return response("Hola, ¿qué necesitas?")
            spec=data["format"]["required"]
            if "respuesta" in spec:
                self.assertNotIn("Sin saludos",str(data))
                return response(json.dumps(dict(respuesta="¡Hola! Te escucho.")))
            self.assertEqual(spec,["control"])
            self.assertIn("perfil",str(data))
            return response(json.dumps(dict(control=review_results.pop(0))))
        client=httpx.AsyncClient(base_url="http://localhost",transport=httpx.MockTransport(transport))
        previous=[dict(text="Un asunto anterior",answer="",reviewed=True)]
        with patch.object(chat.httpx,"AsyncClient",return_value=client),patch.object(chat,"save") as save,patch.object(chat,"audit"):
            events=[json.loads(x) async for x in chat.generate(turn(revision=1),"usuario",{},previous,"")]
            self.assertTrue(events[-1].get("done"),events)
            self.assertTrue(events[-1]["social"])
            self.assertFalse(events[-1]["organized"])
            saved=save.call_args.args[-1]
            self.assertTrue(saved["social"])
            self.assertNotIn("draft",saved)
            self.assertFalse(review_results)
            return requests,saved

    async def test_saludo_corto_generado_y_revisado(self):
        requests,saved=await self.saludo(["valido"])
        self.assertEqual(len(requests),2)
        self.assertEqual(saved["answer"],"Hola, ¿qué necesitas?")
        self.assertTrue(saved["reviewed"])

    async def test_reintento_de_saludo(self):
        requests,saved=await self.saludo(["hechos","valido"])
        self.assertEqual(len(requests),4)
        self.assertEqual(saved["answer"],"¡Hola! Te escucho.")

    async def test_rechazo_no_se_sustituye_por_saludo_pregrabado(self):
        _,saved=await self.saludo(["hechos","hechos"])
        self.assertTrue(saved["withheld"])
        self.assertEqual(saved["answer"],"")
