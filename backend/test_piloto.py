"""Control de acceso y almacenamiento. No genera respuestas de Lina."""
import os
import secrets
import tempfile
import unittest
import uuid
from pathlib import Path
from unittest.mock import patch
from cryptography.fernet import Fernet
from fastapi.testclient import TestClient
from piloto import create_app


class Invitations(unittest.TestCase):
    def setUp(self):
        tmp=tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        folder=Path(tmp.name)
        (folder/"assets").mkdir()
        (folder/"index.html").write_text("<head></head>")
        env=patch.dict(os.environ,DEF_DATA_DIR=tmp.name,DEF_DATA_KEY=Fernet.generate_key().decode(),
                       SECRET_KEY=secrets.token_hex(32),LINA_PILOTO="1")
        env.start()
        self.addCleanup(env.stop)
        self.origin="https://test.trycloudflare.com"
        self.code=secrets.token_urlsafe(32)
        self.c=TestClient(create_app(self.origin,self.code,folder),base_url=self.origin,headers={"Origin":self.origin})
        self.addCleanup(self.c.close)

    def enter(self):
        r=self.c.post("/api/auth/invitacion",json=dict(code=self.code))
        r.raise_for_status()
        return {"Authorization":"Bearer "+r.json()["access_token"]}

    def test_private(self):
        from api.routes.chat import save
        a,b=self.enter(),self.enter()
        user=self.c.get("/api/auth/me",headers=a).json()
        self.c.put("/api/workspace",headers=a,json={"processes":[dict(id="x",title="Uno")]}).raise_for_status()
        save(user["email"],"x",0,str(uuid.uuid4()),dict(text="PRIVADO"))
        self.assertEqual(self.c.get("/api/workspace?owner="+user["email"],headers=b).json()["processes"],[])
        self.assertEqual(self.c.get("/api/chat/lina?thread=x",headers=b).status_code,404)
        self.c.put("/api/workspace",headers=b,json={"processes":[dict(id="x",title="Dos")]}).raise_for_status()
        self.assertEqual(self.c.get("/api/chat/lina?thread=x",headers=b).json()["turns"],[])
        self.assertIn("PRIVADO",self.c.get("/api/chat/lina?thread=x",headers=a).text)
        self.c.delete("/api/auth/salir",headers=a).raise_for_status()
        self.assertEqual(self.c.get("/api/workspace",headers=a).status_code,401)

    def test_public_surface(self):
        self.assertIn("lina-piloto",self.c.get("/caso").text)
        self.assertEqual(self.c.get("/api/workspace").status_code,401)
        self.assertEqual(self.c.get("/caso",headers={"Host":"localhost"}).status_code,403)
        self.assertEqual(self.c.post("/api/auth/invitacion",json={"code":self.code},headers={"Origin":"https://other.test"}).status_code,403)
        self.assertEqual(self.c.post("/api/auth/invitacion",json={"code":"x"*43}).status_code,403)
        h=self.enter()
        for path in ("/docs","/api/gmail/status","/api/tags","/api/workspace/files","/openapi.json"):
            self.assertEqual(self.c.get(path,headers=h).status_code,404)
        for extra in ({"gmail":True},{"document":"x"},{"gmail_account":"x"}):
            data=dict(text="Hola",thread="x",revision=0,request=str(uuid.uuid4()),**extra)
            self.assertEqual(self.c.post("/api/chat/lina",headers=h,json=data).status_code,403)
        self.assertEqual(self.c.put("/api/workspace",headers=h,json={"title":"x"*66000}).status_code,413)

    def test_slots(self):
        for _ in range(10):
            self.enter()
        self.assertEqual(self.c.post("/api/auth/invitacion",json=dict(code=self.code)).status_code,429)

    def test_planner(self):
        from agents.investigacion import available,scope_request
        from types import SimpleNamespace
        self.assertNotIn("solicitar_gmail",available([],[],[]))
        self.assertNotIn("solicitar_gmail",str(scope_request(SimpleNamespace(text="Hola"))))
