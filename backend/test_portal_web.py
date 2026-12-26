"""El conector no comparte perfiles, adjuntos, correo ni datos entre invitaciones."""
from pathlib import Path
import unittest
import os
import secrets
import tempfile
import uuid
from unittest.mock import patch
from cryptography.fernet import Fernet
from fastapi.testclient import TestClient
from piloto import create_app, invitation, PC, PORTAL

class Portal(unittest.TestCase):
    def setUp(self):
        tmp=tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.path=Path(tmp.name)
        (self.path/"assets").mkdir()
        (self.path/"index.html").write_text("<head></head>")
        env=patch.dict(os.environ,DEF_DATA_DIR=tmp.name,DEF_DATA_KEY=Fernet.generate_key().decode(),
                       SECRET_KEY=secrets.token_hex(32),LINA_PILOTO="1")
        env.start()
        self.addCleanup(env.stop)
        self.code=secrets.token_urlsafe(32)
        self.c=TestClient(create_app(PC,self.code,self.path,web=True),base_url=PC,headers={"Origin":PORTAL})
        self.addCleanup(self.c.close)

    def enter(self):
        res=self.c.post("/api/auth/invitacion",json={"code":self.code})
        res.raise_for_status()
        return {"Authorization":"Bearer "+res.json()["access_token"]}

    def test_origin(self):
        r=self.c.options("/api/chat/lina", headers={"Access-Control-Request-Method":"POST"})
        self.assertEqual(r.headers["Access-Control-Allow-Origin"],PORTAL)
        self.assertNotIn("allow-credentials",str(r.headers).lower())
        self.assertEqual(self.c.options("/api/chat/lina",headers={"Origin":"null"}).status_code,403)
        self.assertEqual(self.c.post("/api/auth/invitacion",json=dict(code=self.code),headers={"Origin":"https://other.example"}).status_code,403)
        self.assertEqual(self.c.post("/api/auth/invitacion",json=dict(code="z"*43)).status_code,403)
        self.assertNotIn(self.code,self.c.get("/").text)
        self.assertEqual(self.c.get("/api/workspace").status_code,401)

    def test_one_temporary_panel_per_visitor(self):
        from api.routes import chat
        a,b=self.enter(),self.enter()
        user=self.c.get('/api/auth/me',headers=a).json()
        self.assertNotIn('@example.invalid',user['email'])
        self.assertFalse(user['guest'])
        self.c.put('/api/workspace',json=dict(processes=[dict(id='p',title='Consulta',kind='chat')]),headers=a).raise_for_status()
        chat.save(user['email'],'p',0,str(uuid.uuid4()),dict(text='Un asunto',answer='Prueba',route=True,
                   draft=dict(title='Asunto de prueba',summary='Una consulta de prueba.',sources=[],pending=[],actions=[],events=[])))
        r=self.c.get('/api/workspace',headers=a)
        self.assertEqual(r.json()['processes'][0]['kind'],'case')
        self.assertEqual(r.headers['access-control-allow-origin'],PORTAL)
        self.assertEqual(self.c.get('/api/workspace',headers=b).json()['processes'],[])
        self.assertEqual(self.c.get('/api/chat/lina?thread=p',headers=b).status_code,404)
        for path in ('/api/gmail/status','/api/tags','/api/workspace/files','/docs','/api/auth/login'):
            self.assertEqual(self.c.get(path,headers=a).status_code,404)
        self.c.delete('/api/auth/salir',headers=a).raise_for_status()
        self.assertEqual(self.c.get('/api/workspace',headers=a).status_code,401)

    def test_destination(self):
        self.assertEqual(invitation(PC,self.code),PORTAL+"/#prueba=pc."+self.code)
        self.assertEqual(invitation("https://a-b.trycloudflare.com",self.code),PORTAL+"/#prueba=a-b."+self.code)
        with self.assertRaises(ValueError):
            invitation("https://a-b.trycloudflare.com.other.invalid",self.code)
