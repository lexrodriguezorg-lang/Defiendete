"""Pruebas de contratos y herramientas sin sustituir la inferencia."""
import unittest
from pydantic import ValidationError
from agents.investigacion import Decision, execute, timeline, cosine
from agents.assistant import messages


class Tools(unittest.TestCase):
    def call(self,tool,query="",document="",history=()):
        return execute(Decision(tool=tool,query=query,referencias=[]),history,document,len(history))[1]

    def test_permissions(self):
        for obj in [dict(tool="shell"),dict(tool="leer_pagina",query="../privado 2"),
                    dict(tool="inventario",owner="otro"),dict(tool="buscar_norma",query="")]:
            with self.assertRaises(ValidationError):
                Decision.model_validate({"query":"","referencias":[],**obj})

    def test_system(self):
        persona="á"*3400+"FIN ORIGINAL"
        prompt=messages(persona,{"title":"Bicentenario"},[],"Hola",[],"contenido oculto")
        self.assertTrue(prompt[0]["content"].startswith(persona))
        self.assertNotIn("Bicentenario",str(prompt))
        self.assertNotIn("contenido oculto",str(prompt))

    def test_pages(self):
        raw="Pág. 1 · borrador\nPág. 2 · "+("x"*4200)+"cedro"
        self.assertIn("cedro",self.call("leer_pagina","D1 2 5",raw)[0]["text"])
        self.assertFalse(self.call("leer_pagina","D2 2",raw))
        self.assertIn("cedro",self.call("buscar_documento","cedro","cedro azul")[0]["text"])

    def test_chronology(self):
        old=[{"text":str(i),"answer":"ocultar"} for i in range(13)]
        self.assertEqual(timeline(old,13)[-1]["turno"],13)
        self.assertNotIn("ocultar",str(self.call("cronologia",history=old)))
        self.assertEqual(len(self.call("cronologia",history=old)),3)

    def test_catalog(self):
        data=self.call("servicios")[0]
        self.assertIn("tarifa pendiente",data["source"])
        self.assertNotIn("S08",data["text"])

    def test_dimension(self):
        with self.assertRaises(ValueError):
            cosine([1],[1])
