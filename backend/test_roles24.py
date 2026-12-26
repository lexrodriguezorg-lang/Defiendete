"""Controles sobre declaraciones ficticias. No ejecutan ni sustituyen al modelo."""
from types import SimpleNamespace
import unittest
from agents import assistant as a


class Roles(unittest.TestCase):
    story = ["Irene Pérez pidió el crédito. Solo ella trabajó allí. Yo firmé como deudor solidario.",
             "Se anunció una audiencia. Desconozco su resultado."]
    summary = "Irene solicitó el crédito y tú firmaste como deudor solidario."
    draft = {"summary": summary, "actions":[{"title":"Revisa la última actuación."}]}

    def test_tercera_persona_en_chat_y_ficha(self):
        for text in ("¿Quién es Irene Pérez?", "Tú eres Irene.", "Irene es la deudora y la codeudora.",
                     "Irene Pérez figura como deudora solidaria.", "¿Quién es Elsa?",
                     "La audiencia ya pasó y el juzgado decidió.", "¿Usted firmó?"):
            for draft in (None, self.draft):
                with self.subTest(answer=text, closing=bool(draft)), self.assertRaises(a.Unsupported):
                    a.role_check(text,self.story,draft)

    def test_distingue_las_personas(self):
        for text in (self.summary,"Irene no es la codeudora. Tú firmaste como deudor solidario.",
                     "Pregunta si la audiencia se celebró.", "¿La audiencia se celebró?",
                     "No sabemos si efectivamente se celebró la audiencia.",
                     "El correo dice «Usted debe comparecer»."):
            a.role_check(text,self.story,self.draft)

    def test_roles_y_rectificaciones_expresas(self):
        records=["Raquel firmó como codeudora. Yo también firmé como codeudor."]
        a.role_check("Raquel es codeudora.", records)
        records=self.story+["Me llegó el acta. La audiencia se celebró."]
        a.role_check("Según tu aclaración, la audiencia se celebró.",records)

    def test_se_respeta_una_aclaracion(self):
        records=["Yo nunca trabajé allí."]
        with self.assertRaises(a.Unsupported):
            a.role_check("¿Puedes confirmar si trabajaste allí?",records)
        a.role_check("¿Trabajaste allí?",["Quiero aclarar quién trabajó en ese lugar."])
        a.role_check("¿Qué contrato firmaste?",records)

    def test_tuteo_en_todas_las_instrucciones(self):
        for req in (a.messages("",{},[],"Consulta",[],""), a.direct_messages("","Hola"),
                    a.recovery_prompt([],SimpleNamespace(text="Consulta"))):
            self.assertIn("Tutea",req[0]["content"])
