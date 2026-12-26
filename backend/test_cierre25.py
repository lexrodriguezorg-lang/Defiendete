"""Verificación de cierre con declaraciones ficticias."""
import json
import unittest
from types import SimpleNamespace
from agents import contraste, assistant
from unittest.mock import AsyncMock, Mock

class Cierre(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.old=[dict(text="Hola, ¿en qué me puedes ayudar?"),
            dict(text="Sofía pidió un préstamo al Fondo de Ahorro del Norte. Yo firmé como deudor solidario. Quiero responder sin perjudicarla.",withheld=True),
            dict(text="Según el aviso del Juzgado 51, soy demandado. No sé si se celebró la audiencia."),
            dict(text="Organiza mi caso",route_requested=True)]
        self.turn=SimpleNamespace(text="¿Qué puedo hacer ahora?",route=True,document="",revision=len(self.old))
        self.data=dict(titulo="Radicado del Juzgado 51",situacion="Sofía pidió el préstamo y tú firmaste como deudor solidario. Quieres responder sin perjudicarla.",
          pendiente="Falta confirmar si hubo audiencia.",paso="Busca en el aviso el número del proceso.",soportes="Aviso completo.",
          fechas=[],autoridad="Juzgado 51",radicado="",calidad="",servicio="ninguno")

    def test_calidad_asunto_y_origen(self):
        from agents import expediente
        answer,_,draft=expediente.build(json.dumps(self.data),[],self.old,self.turn)
        self.assertEqual(draft["role"],"deudor solidario")
        self.assertEqual(draft["title"],"Deuda con el Fondo de Ahorro del Norte")
        self.assertNotIn("reference",draft)
        self.assertIn("Declaración · turno 2 · calidad: deudor solidario",draft["sources"])
        assistant.role_check(answer,[x["text"] for x in self.old],draft)
        self.assertEqual(expediente.explicit_role(["Sofía firmó como codeudora."]), "")
        self.assertEqual(expediente.explicit_role(["No sé si firmé como codeudor."]), "")
        self.assertEqual(expediente.explicit_role(["Firmé como codeudor.","Corrijo, no soy codeudor."]), "")
        self.assertEqual(expediente.explicit_role(["Firmé como fiador.","Corrijo, firmé como codeudor."]), "codeudor")

    async def test_solo_frases_reales_incluso_si_se_omitio_el_indice(self):
        from agents import expediente
        answer,_,draft=expediente.build(json.dumps(self.data),[],self.old,self.turn)
        review,records=contraste.review_request(self.turn,self.old,{},[],answer,draft)
        self.assertNotIn("Hola",str(records))
        self.assertNotIn("Organiza mi caso",str(records))
        self.assertIn("Yo firmé",str(records))
        c=AsyncMock()
        def frame(control):
            r=Mock()
            r.raise_for_status.return_value.json.return_value=dict(model="lina",done=True,message={"content":json.dumps(dict(control=control,frase="ninguna"))})
            return r
        c.post.return_value=frame("hechos")
        with self.assertRaises(assistant.Unsupported):
            await contraste.review(c,self.turn,self.old,{},[],answer,draft,{})
        c.post.return_value=frame("valido")
        await contraste.review(c,self.turn,self.old,{},[],answer,draft,{})
        self.assertIn("«Yo firmé como deudor solidario.»",draft["sources"][0])

    def test_corregir_no_elimina_los_hechos(self):
        previous=[dict(text="Hola"),dict(text="Me llegó el contrato.",answer="Entiendo, Luisa."),dict(text="Pide una ruta.",route_requested=True)]
        req=assistant.messages("Perfil",{},previous,"Quiero revisarlo.",[],"")
        self.assertIn("Me llegó el contrato.",str(req))
        self.assertNotIn("Luisa",str(req))
        self.assertNotIn("Pide una ruta",str(req))
