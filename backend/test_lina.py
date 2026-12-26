"""Pruebas del piloto sin invocar ni sustituir al modelo de Dirección."""
import json
import os
import tempfile
import unittest
import uuid
from pathlib import Path
from unittest.mock import patch

from cryptography.fernet import Fernet
from fastapi.testclient import TestClient
from agents.assistant import messages, check, Unsupported
from rag.lina import locate,search


class Pilot(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        tmp=tempfile.TemporaryDirectory()
        cls.addClassCleanup(tmp.cleanup)
        cls.folder=Path(tmp.name)
        env=patch.dict(os.environ,DEF_DATA_DIR=tmp.name,DEF_DATA_KEY=Fernet.generate_key().decode(),
                       SECRET_KEY=uuid.uuid4().hex*2, LINA_BIBLIOTECA=str(cls.folder/'index.json'))
        env.start()
        cls.addClassCleanup(env.stop)
        locate.cache_clear()
        cls.addClassCleanup(locate.cache_clear)
        from main import app
        cls.app=app
        cls.c=TestClient(app,base_url='http://127.0.0.1:8010')
        cls.addClassCleanup(cls.c.close)
        cls.headers=[]
        for email in ('piloto1@example.org','piloto2@example.org'):
            r=cls.c.post('/api/auth/register',json=dict(nombre='Piloto',email=email,password=uuid.uuid4().hex,role='ciudadano'))
            r.raise_for_status()
            h={'Authorization':'Bearer '+r.json()['access_token']}
            cls.headers.append(h)
            cls.c.put('/api/workspace',headers=h,json={'processes':[dict(id='a',title='Cobro'),dict(id='b',title='Noticia')]}).raise_for_status()

    def test_private(self):
        from api.routes.chat import save
        req=str(uuid.uuid4())
        save('piloto1@example.org','a',0,req,{'text':'MARCADOR-PRIVADO'})
        with TestClient(self.app,base_url='http://127.0.0.1:8010') as c:
            for k,case,count in [(0,'a',1),(1,'a',0),(0,'b',0)]:
                r=c.get('/api/chat/lina?thread='+case,headers=self.headers[k])
                self.assertEqual(r.json()['revision'],count)
                self.assertEqual(len(r.json()['turns']),count)
            self.assertNotIn(b'MARCADOR-PRIVADO',(self.folder/'workspace.sqlite3').read_bytes())
            for rev in (0,1):
                r=c.post('/api/chat/lina',headers=self.headers[0],json=dict(thread='a',revision=rev,request=req,text='Duplicado'))
                self.assertEqual(r.status_code,409)

    def test_scope(self):
        self.assertIn(self.c.get('/api/chat/lina?thread=a').status_code,(401,403))
        self.assertEqual(self.c.get('/api/chat/lina?thread=otro',headers=self.headers[0]).status_code,404)
        for extra in ('owner','history','hits','model','tools'):
            r=self.c.post('/api/chat/lina',headers=self.headers[0],json=dict(thread='a',revision=0,request=str(uuid.uuid4()),text='Pregunta',**{extra:'externo'}))
            self.assertEqual(r.status_code,422)
        self.assertEqual(self.c.get('/health',headers={'Origin':'https://example.org'}).status_code,403)
        self.assertEqual(self.c.get('/api/setup/status').status_code,404)
        self.assertNotIn('/api/cases/conversar',self.app.openapi()['paths'])

    def test_relation_needs_support(self):
        r=self.c.put('/api/workspace',headers=self.headers[0],json={'revision':1,'processes':[dict(id='a',title='Cobro',relation='Mismo origen')]})
        self.assertEqual(r.status_code,422)

    def test_extract(self):
        def upload(name,data):
            return self.c.post('/api/chat/extract',headers=self.headers[0],files={'file':(name,data)})
        r=upload('piloto.txt',('á'*97000).encode()).json()
        self.assertTrue(r['partial'])
        self.assertEqual(len(r['text']),96000)
        self.assertEqual(upload('sintexto.pdf',b'invalido').status_code,422)
        self.assertEqual(upload('vacio.txt',b'').status_code,413)

    def test_index(self):
        p=self.folder/'index.json'
        p.write_text(json.dumps({'items':[{'source':'Archivo A','text':'Expediente cedro'}]}))
        before=p.read_bytes()
        self.assertEqual(len(search('cedro')[1]),1)
        self.assertEqual(search('manzano')[1],[])
        self.assertEqual(before,p.read_bytes())

    def test_checks(self):
        for label in ('He consultado el portal','Ya verifiqué tu radicado','[2]','El proceso figura activo','Ejecuté una herramienta'):
            with self.assertRaises(Unsupported):check(label,1)
        check('Sin acceso externo. [1]',1)

    def test_history(self):
        old=[dict(text=str(i),answer='z'*800,document='') for i in range(50)]
        items=messages('',{},old,'Pregunta',[],'')
        self.assertTrue(12<len(items)<102)
        self.assertEqual(items[-3]['content'],'49')
        self.assertNotIn('0',[i['content'] for i in items])


    def test_private_feedback(self):
        from api.routes.chat import save
        req=str(uuid.uuid4())
        save('piloto2@example.org','b',0,req,{'text':'Piloto','route':True,'service':{'code':'S02'}})
        data=dict(request=req,thread="b",useful=True,interested=True)
        def put(i,d):
            return self.c.put('/api/chat/valoracion',headers=self.headers[i],json=d)
        self.assertEqual(put(0,data).status_code,404)
        self.assertEqual(put(1,dict(data,thread='a')).status_code,404)
        self.assertEqual(put(1,dict(data,price=3)).status_code,422)
        self.assertEqual(put(1,data).json(),dict(useful=True,interested=True))
        self.assertEqual(put(1,dict(data,interested=False)).json(),dict(useful=True,interested=False))
        row=self.c.get('/api/chat/lina?thread=b',headers=self.headers[1]).json()['turns'][0]
        self.assertFalse(row['evaluation']['interested'])

    def test_closure_contract(self):
        from agents.orientacion import parse,FIELDS
        item={k:"dato de prueba" for k in FIELDS}
        self.assertIsNone(parse(json.dumps(dict(item,servicio='ninguno')),[])[1])
        self.assertEqual(parse(json.dumps(dict(item,servicio='S02')),[])[1]['name'],'Análisis documental')
        for invalid in [dict(servicio='S99'),dict(servicio='S02',precio=1),dict(servicio='ninguno',paso='[3]')]:
            with self.assertRaises(Unsupported):
                parse(json.dumps({**item,**invalid}),[])
