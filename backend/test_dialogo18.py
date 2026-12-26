"""Contratos de diálogo y reintento con transporte de prueba, sin datos privados."""
import json
import unittest
import uuid
from unittest.mock import patch
import httpx
from agents import assistant


class Dialogo(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        from api.routes import chat
        self.old=[dict(text="Marta solicitó el préstamo.",answer="Entiendo, Marta. Gracias.",reviewed=True)]
        self.turn=chat.Turn(thread="test",revision=1,request=uuid.uuid4(),
                            text="No soy Marta. Firmé como deudor solidario.")

    def test_identidad(self):
        for answer in ("Entiendo, Marta. Gracias.","Hola, **Marta**.", "Comprendo, María Isabel."):
            with self.assertRaises(assistant.Unsupported):
                assistant.check(answer,0)
        assistant.check("Por lo que cuentas, Marta pidió el préstamo.",0)

    def test_cierre(self):
        from agents import expediente
        prompt=assistant.messages("Lina",{},self.old,self.turn.text,[],"")
        closure=expediente.closure_prompt(prompt,self.old,self.turn)
        self.assertNotIn("85 palabras",str(closure))
        self.assertIn("Marta solicitó",str(closure))
        self.assertIn("No soy Marta",str(closure))
        self.assertNotIn("Entiendo, Marta",str(closure))

    def test_pregunta(self):
        for q in ("¿Qué pasó? ¿Cómo?", "¿Ya consulté el juzgado?", "¿Qué dice [documento]?", "Texto libre"):
            with self.assertRaises(assistant.Unsupported):
                assistant.read_question(json.dumps({"pregunta":q}))

    async def ensayo(self,control):
        from api.routes import chat
        question="¿Qué información tienes sobre la última actuación?"
        def transport(req):
            if req.url.path=="/api/show":
                return httpx.Response(200,json=dict(details=dict(family="gemma3"),system="Lina"))
            if req.url.path=="/api/ps":
                return httpx.Response(200,json=dict(models=[]))
            data=json.loads(req.content)
            if data["stream"]:
                value="Entiendo, Marta. Gracias."
            elif "pregunta" in data["format"]["required"]:
                self.assertIn("Marta solicitó",str(data))
                self.assertIn("No soy Marta",str(data))
                self.assertNotIn("Entiendo, Marta",str(data))
                value=json.dumps(dict(pregunta=question))
            else:
                value=json.dumps(dict(control=control))
            return httpx.Response(200,json=dict(model="lina",done=True,message=dict(content=value)))
        client=httpx.AsyncClient(base_url="http://localhost",transport=httpx.MockTransport(transport))
        with patch.object(chat.httpx,"AsyncClient",return_value=client),patch.object(chat,"save") as save, \
             patch.object(chat,"audit"),patch.object(chat,"investigate",return_value=([],"",[],[])):
            events=[json.loads(line) async for line in chat.generate(self.turn,"test",{},self.old,"")]
            self.assertTrue(events[-1].get("done"),events)
            self.assertNotIn("Entiendo, Marta",str(events))
            saved=save.call_args.args[-1]
            self.assertEqual(saved["text"],self.turn.text)
            self.assertEqual(saved["answer"],question if control=="valido" else "")
            self.assertEqual(saved["withheld"],control!="valido")

    async def test_recuperar(self):
        await self.ensayo("valido")

    async def test_no_publicar_rechazo(self):
        await self.ensayo("hechos")
