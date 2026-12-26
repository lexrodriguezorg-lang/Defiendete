"""Regresión de identidad y selección de material en el chat. Sin modelo simulado."""
import os
import sqlite3
import tempfile
import unittest
from contextlib import closing
from pathlib import Path
from unittest.mock import patch

from agents.assistant import check, messages, Unsupported
from rag.intent import query
from rag.lina import locate, retrieve

QUESTION = "Hola Lina. a qué te dedicas?"
INCIDENT = 'Según el documento "DECRETO-2585-2008.md", soy miembro de la Comisión de Honor para el Bicentenario.'
CASE = {"title": QUESTION, "verification": "Por verificar", "role": "Por confirmar"}
OLD = {"text": QUESTION, "document": "", "answer": INCIDENT}


class RetrievalTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        path = Path(temp.name) / "biblioteca_juridica.sqlite3"
        env = patch.dict(os.environ, LINA_BIBLIOTECA=str(path))
        env.start()
        self.addCleanup(env.stop)
        locate.cache_clear()
        self.addCleanup(locate.cache_clear)
        with closing(sqlite3.connect(path)) as conn, conn:
            conn.executescript("""
                CREATE TABLE normas(archivo,sha256);
                CREATE TABLE revisiones_normativas(archivo,estado,fundamento,fuente);
                CREATE VIRTUAL TABLE buscador USING fts5(archivo,contenido);
            """)
            for name, passage in [
                ("archivo-a.md","Lina Moreno. Bicentenario de la Independencia."),
                ("archivo-b.md","Lina, archivo de prensa."),
                ("archivo-c.md","Lina, archivo histórico."),
                ("archivo-d.md","Proceso ejecutivo. Deuda. Embargo."),
                ("archivo-e.md","Empleados de la biblioteca."),
                ("LEY-80-1993.md","Contratación. Artículo 1."),
                ("LEY-1564-2012.md","Artículo 422. Título ejecutivo.")
            ]:
                conn.execute("INSERT INTO normas VALUES (?,?)",(name,""))
                conn.execute("INSERT INTO buscador VALUES (?,?)",(name,passage))

    def test_identity_prompt(self):
        source,hits=retrieve(QUESTION,[])
        self.assertEqual((source,hits),("",[]))
        prompt=messages("Identidad local",CASE,[OLD],QUESTION,hits,"")
        self.assertEqual([x["role"] for x in prompt],["system","user"])
        self.assertIn("Identidad local",prompt[0]["content"])
        self.assertEqual(prompt[-1]["content"],QUESTION)
        self.assertNotIn("Bicentenario",str(prompt))

    def test_social_and_memory_do_not_even_open_index(self):
        with patch("rag.lina.locate",side_effect=AssertionError("abrió la biblioteca")):
            for q in [QUESTION,"Buenas tardes, Lina", "¿Quién eres?", "¿Cómo te llamas?",
                      "¿Qué puedes hacer por mí?", "Gracias", "¿Qué clave ficticia te di?"]:
                self.assertEqual(retrieve(q,[{"text":"Deuda y embargo"}]),("",[]))

    def test_legal_greeting(self):
        q="Hola Lina, tengo una deuda y un embargo. ¿Qué debo revisar?"
        source,hits=retrieve(q,[])
        self.assertIn("SQLite",source)
        self.assertEqual([h["source"] for h in hits],["archivo-d.md"])
        self.assertNotIn("lina",query(q,[]))
        self.assertIn("archivo-d.md",messages("",CASE,[],q,hits,"")[-1]["content"])

    def test_followup_only_from_user(self):
        old=[{"text":"Es una deuda con embargo.", "answer":INCIDENT}]
        self.assertEqual(query("¿Qué ley aplica?",old),"deuda embargo")
        self.assertEqual(retrieve("¿Qué ley aplica?",[OLD]),("",[]))
        self.assertEqual(retrieve("Gracias",old),("",[]))

    def test_insufficient_overlap(self):
        self.assertEqual(retrieve("Un fondo de empleados me cobra una deuda",[])[1],[])

    def test_named_laws(self):
        for q,src in [("Lina, ¿qué dice la Ley 80 de 1993?","LEY-80-1993.md"),
                      ("¿Qué dice el artículo 422?", "LEY-1564-2012.md")]:
            self.assertEqual([h["source"] for h in retrieve(q,[])[1]],[src])

    def test_no_false_role(self):
        for s in [INCIDENT,"Soy **integrante** de la Comisión.","Formo parte de la Corte."]:
            with self.assertRaises(Unsupported):
                check(s,3)
        check("No soy miembro de la Comisión.",0)
        check("Soy Lina, asistente virtual.",0)

    def test_history_filters_only_incident(self):
        data=[OLD,{"text":"Mi clave ficticia es Cedro 84.", "document":"", "answer":"Recibido."}]
        prompt=messages("",CASE,data,"¿Cuál fue mi clave?",[],"")
        self.assertNotIn("Bicentenario",str(prompt))
        self.assertNotIn(QUESTION,str(prompt))
        self.assertIn("Cedro 84",str(prompt))

class PreciseSearch(unittest.TestCase):
    def test_no_unrelated_executive(self):
        from central_juridica import Central
        with tempfile.TemporaryDirectory() as root:
            with closing(sqlite3.connect(Path(root)/"biblioteca_juridica.sqlite3")) as c,c:
                c.executescript("""
                CREATE TABLE normas(archivo,sha256);
                CREATE TABLE revisiones_normativas(archivo,estado,fundamento,fuente);
                CREATE VIRTUAL TABLE buscador USING fts5(archivo,contenido);
                INSERT INTO normas VALUES ('A',''),('B','');
                INSERT INTO buscador VALUES ('A','Secretario ejecutivo del despacho');
                INSERT INTO buscador VALUES ('B','Artículo 422. Título ejecutivo.');
                """)
            hits=Central(root).search("título ejecutivo",precise=True)
            self.assertEqual([h["archivo"] for h in hits],["B"])
