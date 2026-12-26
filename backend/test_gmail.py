"""Contratos de Gmail con mensajes ficticios. Ninguna llamada a Google ni a Lina."""
import base64
import json
import os
import tempfile
import time
import unittest
import uuid
from pathlib import Path
from unittest.mock import patch
from urllib.parse import urlsplit,parse_qs
from cryptography.fernet import Fernet
from fastapi.testclient import TestClient
from agents.correo import Mailbox, MAIL, decoded
from agents.investigacion import available, validated


class Messages(unittest.TestCase):
    def setUp(self):
        self.box=Mailbox("test@example.org",{})
        self.messages={
            "": {"messages":[{"id":"abc"}]},
            "metadata":{"payload":{"headers":[{"name":"Subject","value":"Aviso ficticio"}]}},
            "full":{"payload":{"parts":[
                {"mimeType":"text/html","body":{"data":base64.urlsafe_b64encode(
                    b'<script>secreto</script><p>Aviso </p><img src="https://example.net/pixel">').decode()}},
                {"filename":"nota.txt","body":{"size":6,"attachmentId":"xyz"}},
                {"filename":"salida.exe","body":{"size":100,"attachmentId":"abc"}}]}},
            "/abc/attachments/xyz":{"data":"Q0VEUk8="}}
        self.box.get=lambda path,**kwargs:self.messages[kwargs.get("format",path)]

    def test_permission(self):
        self.assertFalse(MAIL.intersection(available([],[],[])))
        self.assertEqual(MAIL.intersection(available([],[],[],mail=self.box)),{"buscar_correo"})
        with self.assertRaises(ValueError):
            validated('{"tool":"leer_correo","query":"M1"}',available([],[],[]))

    def test_selection(self):
        self.box.execute("buscar_correo","Fondo de prueba")
        self.assertNotIn("buscar_correo",self.box.menu())
        self.assertNotIn("leer_adjunto",self.box.menu())
        msg=self.box.execute("leer_correo","M1")[0]
        self.assertIn("Aviso",msg["text"])
        self.assertNotIn("secreto",msg["text"])
        self.assertNotIn("pixel",msg["text"])
        self.assertEqual(list(self.box.files),["A1"])
        self.assertEqual(self.box.execute("leer_adjunto","A1")[0]["text"],"CEDRO")
        self.assertFalse(self.box.menu())

    def test_unauthorized(self):
        self.box.execute("buscar_correo","proceso")
        for q in ["M2","../other","https://example.org","abc"]:
            with self.assertRaises(ValueError):
                self.box.execute("leer_correo",q)
        with self.assertRaises(ValueError):
            decoded({"data":"Q0VEUk8="},2)

    def test_expired(self):
        with self.assertRaises(PermissionError):
            Mailbox("none@example.org",{}).get("")


class Auth(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        folder=tempfile.TemporaryDirectory()
        cls.addClassCleanup(folder.cleanup)
        cls.root=Path(folder.name)
        env=patch.dict(os.environ,DEF_DATA_DIR=folder.name,DEF_DATA_KEY=Fernet.generate_key().decode(),
                       SECRET_KEY=uuid.uuid4().hex*2)
        env.start()
        cls.addClassCleanup(env.stop)
        from main import app
        cls.c=TestClient(app,base_url="http://127.0.0.1:8010",follow_redirects=False)
        cls.addClassCleanup(cls.c.close)
        cls.headers=[]
        for i in range(2):
            res=cls.c.post("/api/auth/register",json={"email":f"mail{i}@example.org","nombre":"Piloto",
                      "role":"ciudadano","password":uuid.uuid4().hex}).raise_for_status()
            cls.headers.append({"Authorization":"Bearer "+res.json()["access_token"]})

    def test_full_flow(self):
        from api.routes import gmail
        h=self.headers[0]
        self.assertIn(self.c.get("/api/gmail/status").status_code,(401,403))
        cfg={"installed":{"client_id":"123456-test.apps.googleusercontent.com","client_secret":"test_secret_123456"}}
        self.c.post("/api/gmail/client",headers=h,files={"file":("local.json",json.dumps(cfg))}).raise_for_status()
        self.assertNotIn(b"test_secret_123456",(self.root/"workspace.sqlite3").read_bytes())
        data=self.c.post("/api/gmail/connect",headers=h).raise_for_status().json()
        url=urlsplit(data["url"])
        params=parse_qs(url.query)
        self.assertEqual(url.hostname,"accounts.google.com")
        self.assertEqual(params["scope"],[gmail.SCOPE])
        self.assertEqual(params["code_challenge_method"],["S256"])
        self.assertNotIn("test_secret",data["url"])
        callback="/api/gmail/callback?code=fake&state="+params["state"][0]
        self.assertEqual(self.c.get(callback+"x").status_code,400)
        with patch.object(gmail,"exchange",return_value={"token":"token-local","account":"mail@example.org","expires":time.monotonic()+60}):
            self.assertEqual(self.c.get(callback).headers["location"],"/caso?gmail=ok")
        self.assertEqual(self.c.get(callback).status_code,400)
        self.assertEqual(self.c.get("/api/gmail/status",headers=h).json(),{"configured":True,"account":"mail@example.org","threads":[]})
        self.assertEqual(self.c.get("/api/gmail/status",headers=self.headers[1]).json(),{"configured":False,"account":None})
        self.c.delete("/api/gmail/session",headers=h).raise_for_status()
        self.assertIsNone(gmail.session("mail0@example.org"))

    def test_thread_permission(self):
        from api.routes import gmail
        account="pilot@example.org"
        email="mail0@example.org"
        grant={"account":account,"token":"local","expires":time.monotonic()+60}
        with patch.dict(gmail.sessions,{email:grant}):
            h=self.headers[0]
            data={"thread":"case1","account":account,"enabled":True}
            url="/api/gmail/access"
            self.assertEqual(self.c.put(url,headers=self.headers[1],json=data).status_code,409)
            self.assertEqual(self.c.put(url,headers=h,json=dict(data,account="other")).status_code,409)
            self.assertEqual(self.c.put(url,headers=h,json=data).json()["threads"],["case1"])
            first=Mailbox(email,grant,"case1")
            second=Mailbox(email,grant,"case1")
            self.assertIsNotNone(first.permission)
            self.assertIs(first.permission,second.permission)
            self.assertIsNone(Mailbox(email,grant,"case2").permission)
            self.assertEqual(self.c.put(url,headers=h,json=dict(data,enabled=False)).json()["threads"],[])
            self.c.put(url,headers=h,json=data).raise_for_status()
            with self.assertRaises(PermissionError):
                first.get("")
            self.assertIsNot(first.permission,Mailbox(email,grant,"case1").permission)
            grant["expires"]=0
            self.assertIsNone(gmail.session(email))

    def test_connect_returns_to_consented_thread(self):
        from api.routes import gmail
        h=self.headers[0]
        with patch.object(gmail,"config",return_value={"client_id":"test"}):
            req=self.c.post("/api/gmail/connect?thread=case1",headers=h).json()
            state=parse_qs(urlsplit(req["url"]).query)["state"][0]
            with patch.object(gmail,"exchange",return_value={"account":"example","expires":time.monotonic()+60}):
                result=self.c.get("/api/gmail/callback?code=fake&state="+state)
            self.assertEqual(result.headers["location"],"/caso?gmail=ok&actuacion=case1")
            self.assertEqual(self.c.get("/api/gmail/status",headers=h).json()["threads"],["case1"])
            self.c.delete("/api/gmail/session",headers=h)

    def test_reject_extra_permissions(self):
        from api.routes import gmail
        with patch.object(gmail.httpx,"Client") as client:
            res=client.return_value.__enter__.return_value.post.return_value
            res.raise_for_status.return_value.json.return_value={"scope":gmail.SCOPE+" gmail.modify"}
            with self.assertRaises(ValueError):
                gmail.exchange("test","test",{})


class Evidence(unittest.TestCase):
    def test_header_only_blocked(self):
        from agents.correo import mail_problem
        from agents.investigacion import select
        box=Mailbox("a@example.org",{})
        box.searched=True
        pool=[dict(tipo=t,gmail_id="abc",text="texto") for t in
              ("encabezado Gmail","lista de adjuntos Gmail","correo Gmail","archivo Gmail")]
        self.assertFalse(select(pool,[1,2]))
        self.assertTrue(mail_problem(box,pool[:2]))
        self.assertTrue(mail_problem(box,[{"tipo":"biblioteca","text":"norma"}]))
        for i in (3,4):
            self.assertIsNone(mail_problem(box,select(pool,[i])))
        self.assertIsNone(mail_problem(None,[]))

    def test_choices_after_failure(self):
        from agents.investigacion import planning_request
        from types import SimpleNamespace
        box=Mailbox("a@example.org",{})
        box.searched=True
        box.ids={"M1":("abc","t"),"M2":("def","t")}
        box.opened.add("M1")
        trace=[{"tool":"leer_correo","failed":True}]
        allowed=available([],[],trace,False,box)
        schema=planning_request({},[],SimpleNamespace(text="Consulta"),[],trace,[],False,box)["format"]
        opts=schema["properties"]["tool"]["enum"]
        self.assertIn("leer_correo:M2",opts)
        self.assertNotIn("leer_correo:M1",opts)
        for name in ("leer_correo:M1","leer_correo:M7","leer_correo","leer_adjunto:A1"):
            with self.assertRaises(ValueError):
                validated(json.dumps({"tool":name,"query":"M2"}),allowed,box)
        self.assertEqual(validated('{"tool":"leer_correo:M2","query":"M1"}',allowed,box).query,"M2")

    def test_detached_text(self):
        box=Mailbox("a@example.org",{})
        box.searched=True
        box.ids={"M1":("abc","t")}
        box.get=lambda path,**kw: ({"payload":{"mimeType":"text/plain","body":{"attachmentId":"xyz"}}}
                                   if path=="/abc" else {"data":"Q0VEUk8="})
        self.assertEqual(box.execute("leer_correo","M1")[0]["text"],"CEDRO")

    def test_no_text(self):
        box=Mailbox("a@example.org",{})
        box.searched=True
        box.ids={"M1":("abc","t")}
        box.get=lambda *a,**kw:{"payload":{"filename":"nota.txt","body":{"data":"Q0VEUk8="}}}
        hits=box.execute("leer_correo","M1")
        self.assertEqual([h["tipo"] for h in hits],["lista de adjuntos Gmail"])
        self.assertIn("leer_adjunto",box.menu())


class CitationChecks(unittest.TestCase):
    def setUp(self):
        self.text="La reunión queda programada para el martes."
        self.hits=[dict(tipo="encabezado Gmail",text=self.text,gmail_id="a"),
                   dict(tipo="correo Gmail",text=self.text,gmail_id="a")]
        self.row=dict(fuente=2,cita=self.text,alcance="Fecha anunciada.")

    def render(self,**changes):
        from api.routes.chat import mail_answer
        return mail_answer(json.dumps(dict(hallazgos=[dict(self.row,**changes)],cierre="")),self.hits)

    def test_literal(self):
        self.assertIn("» [2]",self.render())

    def test_wrong_source(self):
        from agents.assistant import Unsupported
        for index in (1,0,3,True):
            with self.assertRaises(Unsupported):
                self.render(fuente=index)

    def test_changed_text(self):
        from agents.assistant import Unsupported
        with self.assertRaises(Unsupported):
            self.render(cita=self.text.replace("martes","jueves"))

    def test_no_unverified_actions(self):
        from agents.assistant import Unsupported
        with self.assertRaises(Unsupported):
            self.render(alcance="He consultado el portal judicial.")

    def test_no_claimed_source_in_analysis(self):
        from agents.assistant import Unsupported
        with self.assertRaises(Unsupported):
            self.render(alcance="Acta [3]")


class ConsentFlow(unittest.TestCase):
    def test_permission_is_not_read_access(self):
        allowed=available([],[],[])
        self.assertIn("solicitar_gmail",allowed)
        self.assertFalse(MAIL.intersection(allowed))
        self.assertNotIn("solicitar_gmail",available([],[],[],True))

    def test_explicit_review_starts_with_search_or_clarification(self):
        from agents.investigacion import planning_request
        from types import SimpleNamespace
        box=Mailbox("a@example.org",{})
        request=planning_request({},[{"text":"Mensaje anterior"}],SimpleNamespace(text="Sigue"),[],[],[],False,box)
        self.assertEqual(set(request["format"]["properties"]["tool"]["enum"]),{"buscar_correo","aclarar_busqueda"})
        self.assertFalse(box.searched)

    def test_autonomous_menu(self):
        box=Mailbox("a@example.org",{"threads":{"one":object()}},"one")
        options=available([],[],[],False,box)
        self.assertIn("responder",options)
        self.assertIn("buscar_correo",options)
        self.assertIn("buscar_norma",options)
        self.assertNotIn("solicitar_gmail",options)
        self.assertFalse(box.searched)

    def test_message_ids_only_for_current_turn(self):
        box=Mailbox("a@example.org",{})
        box.searched=True
        box.ids={"M1":("abc","aviso")}
        self.assertIn("leer_correo",available([],[],[],False,box))
        self.assertNotIn("leer_correo",available([],[],[],False,None))
