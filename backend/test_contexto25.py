"""Declaraciones ficticias y controles previos a la revisión del modelo."""
import unittest
from agents.assistant import check, role_check, Unsupported


class Contexto(unittest.TestCase):
    story=["Elena pidió un crédito. Yo firmé como deudor solidario.",
           "Se anunció una audiencia. Desconozco su resultado. No tengo el radicado a mano."]

    def reject(self,reason,text):
        with self.subTest(text=text), self.assertRaises(Unsupported) as error:
            check(text,0)
            role_check(text,self.story)
        if error.exception:
            self.assertEqual(error.exception.reason,reason)

    def test_instrucciones(self):
        for answer in ("Puedes pedir al juzgado que confirme la fecha.",
                       "Solicita que te envíe el acta.", "Pide al juzgado que verifique el dato.",
                       "Al revisar el correo, busca el número de radicado.",
                       "Al revisar la citación, anota los datos del despacho."):
            check(answer,0)
            role_check(answer,self.story)
        for answer in ("Ya confirmé la fecha.", "Pide que confirme el dato. Envié el acta.",
                       "Al revisar el correo, encontré la citación.", "Pide que confirme lo que confirmé.",
                       "Al revisar el correo, anota el número. He consultado el portal.",
                       "Pide al juzgado que verifique la fecha. Yo ya consulté el portal."):
            self.reject("gestion",answer)

    def test_tuteo(self):
        for answer in ("Le propongo que revise el correo.", "Entiendo que tiene dudas.",
                       "Revise el documento.", "Para empezar, le sugiero pedir el acta."):
            self.reject("trato",answer)
        for answer in ("Te propongo que revises el correo.", "El mensaje dice «Revise el documento».",
                       "Pide que el despacho revise la fecha.", "Elena tiene el contrato."):
            role_check(answer,self.story)

    def test_audiencia(self):
        for answer in ("No consta que la audiencia se celebró.",
                       "No se ha confirmado que se realizó la audiencia.",
                       "No tenemos constancia de que la audiencia se celebró.",
                       "No se sabe si tuvo lugar la audiencia."):
            role_check(answer,self.story)
        for answer in ("La audiencia no se realizó.", "La audiencia se celebró.",
                       "No consta que la audiencia se celebró, pero se aplazó."):
            self.reject("hechos",answer)
        role_check("La audiencia se celebró.",self.story+["El acta confirma que la audiencia se celebró."])

    def test_radicado(self):
        for answer in ("¿Tienes a mano el radicado?", "¿Cuál es el radicado?",
                       "¿Puedes compartir el número de radicado?"):
            self.reject("hechos",answer)
        role_check("Busca el radicado en el encabezado del correo.",self.story)
        role_check("¿Cuál es el radicado?",self.story+["Ya encontré el radicado."])
        role_check("¿Tienes el radicado?",["Recibí una comunicación."])

    def test_intervinientes(self):
        for answer in ("Él es deudor solidario junto con Elena.",
                       "Firmaste como deudor solidario junto a Elena.",
                       "Tú eres el solicitante del crédito."):
            self.reject("identidad",answer)
        role_check("Tú no eres el solicitante del crédito.",self.story)
        role_check("Prepara los documentos junto con Elena.",self.story)
        role_check("Eres deudor solidario junto a Elena.",
                   self.story+["Aclaro que Elena también firmó como deudora solidaria."])
        role_check("Tú eres el solicitante del crédito.",self.story+["Yo también pedí el crédito."])
