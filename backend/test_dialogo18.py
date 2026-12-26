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
        for q in ("¿Qué pasó? ¿Cómo?", "¿Ya consulté el juzgado?", "¿Qué dice [documento]?", "¿Sin cierre"):
            with self.assertRaises(assistant.Unsupported):
                assistant.read_recovery(json.dumps({"respuesta":q}))
        with self.assertRaises(assistant.Unsupported):
            assistant.read_recovery(json.dumps({"pregunta":"Texto libre"}))

    async def ensayo(self,control,question="¿Qué información tienes sobre la última actuación?"):
        from api.routes import chat
        def transport(req):
            if req.url.path=="/api/show":
                return httpx.Response(200,json=dict(details=dict(family="gemma3"),system="Lina"))
            if req.url.path=="/api/ps":
                return httpx.Response(200,json=dict(models=[]))
            data=json.loads(req.content)
            if data["stream"]:
                value="Entiendo, Marta. Gracias."
            elif "respuesta" in data["format"]["required"]:
                self.assertIn("Marta solicitó",str(data))
                self.assertIn("No soy Marta",str(data))
                self.assertNotIn("Entiendo, Marta",str(data))
                value=json.dumps(dict(respuesta=question))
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

    async def test_recuperar_sin_pregunta_forzada(self):
        await self.ensayo("valido","Revisa la copia del documento que firmaste para identificar en qué calidad apareces.")

    async def test_no_publicar_rechazo(self):
        await self.ensayo("hechos")

    def test_cierre_con_partes_y_fecha_incierta(self):
        records=["No soy Marta. Yo firmé como deudor solidario. No sé si se hizo la audiencia."]
        summary="Firmaste como deudor solidario. Marta solicitó el préstamo."
        draft=dict(summary=summary,actions=[dict(title="Verifica el acta.")])
        for line in ("El ciudadano, Marta, es deudor solidario.", "Tú eres Marta.",
                     "La audiencia del 7 de junio no se realizó.", "La audiencia se celebró.",
                     "S04 - Análisis", "Marta figura como deudor solidario."):
            with self.subTest(line=line), self.assertRaises(assistant.Unsupported):
                assistant.role_check(summary+" "+line,records,draft)
        with self.assertRaises(assistant.Unsupported):
            assistant.role_check(summary,records,dict(draft,actions=[dict(title="Solicitar al ciudadano el acta.")]))
        assistant.role_check(summary+" Averigua si la audiencia se realizó.",records,draft)

    def test_organizar_convierte_consulta(self):
        from agents import expediente
        card=dict(id="uno",kind="chat",title="Hola")
        expediente.apply(card,dict(title="Deuda"),original_title="Hola")
        self.assertEqual((card["kind"],card["title"]),("case","Deuda"))


class Historial(unittest.TestCase):
    def test_saludo_anterior_y_expediente(self):
        import tempfile,os
        from cryptography.fernet import Fernet
        from api.routes import workspace,chat
        from db.workspace import database,seal
        user={"email":"prueba@example.org","role":"ciudadano"}
        with tempfile.TemporaryDirectory() as folder,patch.dict(os.environ,DEF_DATA_DIR=folder,DEF_DATA_KEY=Fernet.generate_key().decode()):
            value=workspace.Workspace(processes=[dict(id="a",title="Hola"),dict(id="b",title="Deuda",reference="123")]).model_dump()
            for row in value["processes"]:
                row.pop("kind")
            with database() as db:
                db.execute("INSERT INTO workspaces VALUES (?,?,?)",(user["email"],1,seal(value)))
                db.commit()
            for row in value["processes"]:
                chat.save(user["email"],row["id"],0,str(uuid.uuid4()),dict(text=row["title"],answer=""))
            result=workspace.read_workspace(user=user)
            self.assertEqual([p["title"] for p in result["processes"] if p.get("kind")!="chat"],["Deuda"])
            self.assertTrue(all(x["has_chat"] for x in result["processes"]))
            saved=workspace.save_workspace(workspace.Workspace(**result),user=user)
            self.assertEqual([x["kind"] for x in saved["processes"]],["chat","case"])
