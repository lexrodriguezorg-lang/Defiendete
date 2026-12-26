"""Transiciones de cuenta y privacidad sin crear respuestas del modelo."""
import os
import secrets
import tempfile
import unittest
import uuid
from unittest.mock import patch
from fastapi.testclient import TestClient
from cryptography.fernet import Fernet


class FirstContact(unittest.TestCase):
    def setUp(self):
        folder=tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        env=patch.dict(os.environ,DEF_DATA_DIR=folder.name,DEF_DATA_KEY=Fernet.generate_key().decode(),
                       SECRET_KEY=secrets.token_hex(40))
        env.start()
        self.addCleanup(env.stop)
        from main import app
        self.c=TestClient(app,base_url="http://127.0.0.1:8010")
        self.addCleanup(self.c.close)
        self.creds=dict(mode="register",nombre="Test",email=uuid.uuid4().hex+"@example.org",
                        password=secrets.token_hex(14),thread="one")

    def begin(self,closed=False):
        from api.routes.chat import save
        u=self.c.post("/api/auth/visita").json()
        h={"Authorization":"Bearer "+u["access_token"]}
        self.assertTrue(self.c.get("/api/auth/me",headers=h).json()["guest"])
        self.assertEqual(self.c.get("/api/gmail/status",headers=h).status_code,403)
        self.c.put("/api/workspace",headers=h,json=dict(processes=[dict(id="one",title="Prueba")])).raise_for_status()
        save(u["user"]["email"],"one",0,str(uuid.uuid4()),dict(text="Control de acceso",route=closed,service={"code":"INTERNAL"}))
        return h

    def test_early(self):
        h=self.begin()
        self.assertEqual(self.c.post("/api/auth/continuar",headers=h,json=self.creds).status_code,409)
        self.assertEqual(self.c.get("/api/chat/lina?thread=one",headers=h).json()["revision"],1)

    def test_claim_twice(self):
        for i in (1,2):
            h=self.begin(True)
            history=self.c.get("/api/chat/lina?thread=one",headers=h)
            self.assertNotIn("INTERNAL",history.text)
            self.assertTrue(history.json()["turns"][0]["locked"])
            if i==2:
                attempt=self.c.post("/api/auth/continuar",headers=h,json=dict(self.creds,mode="login",password="invalid"))
                self.assertEqual(attempt.status_code,401)
                self.creds.update(mode="login")
            result=self.c.post("/api/auth/continuar",headers=h,json=self.creds)
            result.raise_for_status()
            self.assertEqual(self.c.get("/api/workspace",headers=h).status_code,401)
            a={"Authorization":"Bearer "+result.json()["access_token"]}
            items=self.c.get("/api/workspace",headers=a).json()["processes"]
            self.assertEqual(len(items),i)
            self.assertEqual(len({x["id"] for x in items}),i)
            self.assertEqual(items[-1]["summary"],"Control de acceso")
            self.assertIn("INTERNAL",self.c.get("/api/chat/lina?thread="+result.json()["thread"],headers=a).text)

    def test_no_foreign_case(self):
        h=self.begin(True)
        self.assertEqual(self.c.post("/api/auth/continuar",headers=h,json=dict(self.creds,thread="unknown")).status_code,404)

    def test_draft_private_and_transferred(self):
        from api.routes.chat import save
        u=self.c.post("/api/auth/visita").json()
        h={"Authorization":"Bearer "+u["access_token"]}
        self.c.put("/api/workspace",headers=h,json=dict(processes=[dict(id="one",title="Entrada")])).raise_for_status()
        draft=dict(title="Expediente A",summary="MARCADOR",pending=["Pregunta A"])
        save(u["user"]["email"],"one",0,str(uuid.uuid4()),dict(text="Entrada",route=True,draft=draft))
        self.assertNotIn("MARCADOR",self.c.get("/api/workspace",headers=h).text)
        self.assertNotIn("MARCADOR",self.c.get("/api/chat/lina?thread=one",headers=h).text)
        result=self.c.post("/api/auth/continuar",headers=h,json=self.creds).json()
        a={"Authorization":"Bearer "+result["access_token"]}
        data=self.c.get("/api/workspace",headers=a).json()
        card=data["processes"][0]
        self.assertEqual(card["summary"],"MARCADOR")
        self.assertEqual(card["title"],"Expediente A")
        card["summary"]="Corrección manual"
        card["pending"].append("Anotación manual")
        self.c.put("/api/workspace",headers=a,json=data).raise_for_status()
        save(self.creds["email"],card["id"],1,str(uuid.uuid4()),
             dict(text="Cambio",route=True,draft=dict(draft,summary="Otro",pending=["Pregunta B"])))
        updated=self.c.get("/api/workspace",headers=a).json()["processes"]
        self.assertEqual(len(updated),1)
        self.assertEqual(updated[0]["summary"],"Corrección manual")
        self.assertEqual(updated[0]["pending"],["Anotación manual","Pregunta B"])

    def test_evidence(self):
        import json
        from types import SimpleNamespace
        from agents.expediente import build,closure_prompt
        from agents.orientacion import FIELDS
        quote="Citación para el 19 de noviembre de 2026"
        old=[dict(text="Juzgado Z, referencia 4567. "+quote,answer="TEXTO DESCARTADO")]
        t=SimpleNamespace(text="Corrección",document="",revision=1,route=False)
        raw=dict.fromkeys(FIELDS,"dato")
        raw.update(titulo="Ficha",autoridad="Juzgado Z",radicado="456",calidad="No consta",
                   servicio="S02",fechas=[dict(dia="2026-11-19",cita=quote),dict(dia="2027-01-19",cita=quote)])
        _,service,draft=build(json.dumps(raw),[],old,t)
        self.assertNotIn("price_cop",service)
        self.assertNotIn("reference",draft)
        self.assertNotIn("role",draft)
        self.assertEqual(draft["authority"],"Juzgado Z")
        self.assertEqual(len(draft["events"]),1)
        prompt=closure_prompt([dict(content=""),dict(content="TEXTO DESCARTADO"),dict(content=t.text)],old,t)
        self.assertIn(quote,prompt[-1]["content"])
        self.assertNotIn("TEXTO DESCARTADO",str(prompt))
