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


class Recovery(unittest.TestCase):
    def test_permissions_by_available_data(self):
        from agents.investigacion import available, DOCUMENT_TOOLS
        self.assertFalse(DOCUMENT_TOOLS.intersection(available([],[],[])))
        self.assertIn("leer_documento",available(["D1"],[],[]))
        for tool in ("servicios","cronologia","cifras","leer_documento"):
            self.assertNotIn(tool,available(["D1"],[{}],[{"tool":tool}]))

    def test_late_document_marker(self):
        doc="Inicio\n"+"Espacio de control. "*210+"\nAviso de cobro del 5 de mayo. Código CEDRO-48"
        _,parts=execute(Decision(tool="leer_documento",query="",referencias=[]),[],doc,0)
        self.assertIn("CEDRO-48",parts[-1]["text"])

    def test_old_protocol_and_memory(self):
        old=[dict(text=f"Declaración {i}",answer="Z"*1500,research=[]) for i in range(13)]
        old[2]["text"]="Corrijo el dato, fue el 18 de abril."
        prompt=messages("L"*5329,{},old,"¿Qué fecha corregí?",[],"")
        self.assertIn("18 de abril",str(prompt))
        self.assertNotIn("ZZZZ",str(prompt))

    def test_isolated_decision(self):
        from agents.investigacion import planning_request
        from types import SimpleNamespace
        event={"tool":"servicios","estado":"Límite de investigación alcanzado","query":"","resultados":[]}
        req=planning_request({},[],SimpleNamespace(text="Mensaje"),[],[event],[],False)
        self.assertNotIn(event["estado"],str(req))
        self.assertNotIn("servicios",req["format"]["properties"]["tool"]["enum"])
        self.assertNotIn("referencias",req["format"]["required"])
        self.assertEqual(messages("L"*5329,{},[],"Mensaje",[],"")[-1]["content"],"Mensaje")

    def test_no_argument_tools(self):
        from agents.investigacion import validated
        import json
        for name in ["cifras","servicios","cronologia"]:
            action=validated(json.dumps({"tool":name,"query":"ordenar"}),[name])
            self.assertEqual(action.query,"")

    def test_reference_boundaries(self):
        from agents.investigacion import select
        refs=[dict(source="A",text="x",tipo="biblioteca")]
        self.assertEqual(select(refs,[0,1,1,2]),refs)
        self.assertEqual(select(refs,[]),[])


class Continuidad06(unittest.TestCase):
    def test_migration(self):
        old = [{"text":"Dije que trabajé allí", "answer":"Conclusión sin verificar",
                "research":[], "protocol":4},
               {"text":"A"*750+" Corrijo, fue otra persona.", "answer":"", "protocol":4}]
        result = messages("Original",{},old,"¿Qué falta?",[],"")
        self.assertIn("Dije que trabajé allí",str(result))
        self.assertIn("Corrijo, fue otra persona.",str(result))
        self.assertNotIn("Conclusión sin verificar",str(result))

    def test_planner(self):
        import json
        from types import SimpleNamespace
        from agents.investigacion import planning_request
        rows = [{"text":str(i),"protocol":10} for i in range(11)]
        rows.append({"text":"B"*700+" La fecha es tentativa.", "protocol":10})
        req = planning_request({},rows,SimpleNamespace(text="¿Qué sigue?"),[],[],[],False)
        data = json.loads(req["messages"][1]["content"])
        self.assertEqual(len(data["declaraciones"]),12)
        self.assertTrue(data["declaraciones"][-1].endswith("La fecha es tentativa."))
        self.assertNotIn("buscar_correo",req["format"]["properties"]["tool"]["enum"])

    def test_current_context(self):
        rows = [{"text":"Aporte", "protocol":10,"research":[], "answer":"C"*700+" cierre"}]
        result = messages("Original",{},rows,"Otra aclaración",[],"")
        self.assertEqual(result[-2]["role"],"assistant")
        self.assertTrue(result[-2]["content"].endswith(" cierre"))
        self.assertEqual(result[-1]["content"],"Otra aclaración")

    def test_no_routing_by_text(self):
        inputs=["Hola","Cobro y proceso","No quiero hablar de eso"]
        systems=[messages("Original",{},[],q,[],"")[0] for q in inputs]
        self.assertEqual(systems[0],systems[1])
        self.assertEqual(systems[1],systems[2])


class IsolatedContext(unittest.TestCase):
    def test_independent_response(self):
        from agents.assistant import direct_messages
        original = "L"*4500+"FINAL"
        data=direct_messages(original,"Mensaje actual")
        self.assertEqual(len(data),2)
        self.assertTrue(data[0]["content"].startswith(original))
        self.assertEqual(data[1],{"role":"user","content":"Mensaje actual"})
        self.assertNotIn("Gmail",data[0]["content"])

    def test_same_scope_choices_for_every_message(self):
        from types import SimpleNamespace
        from agents.investigacion import scope_request
        requests=[scope_request(SimpleNamespace(text=t)) for t in
                  ("hola lina","le doy acceso","¿recuerdas lo anterior?")]
        self.assertTrue(all(r["format"]==requests[0]["format"] for r in requests))
        self.assertTrue(all(len(r["messages"])==2 for r in requests))
        self.assertEqual(set(requests[0]["format"]["properties"]["accion"]["enum"]),
                         {"conversar","evaluar_contexto","preparar_expediente","solicitar_gmail"})

    def test_rejection_category(self):
        from agents.assistant import Unsupported,check
        for raw,reason in [("[5]","referencia"),("He consultado el portal","gestion")]:
            with self.assertRaises(Unsupported) as ctx:
                check(raw,0)
            self.assertEqual(ctx.exception.reason,reason)

class OutputReview(unittest.TestCase):
    def test_unfinished_answer_is_not_memory(self):
        from agents.assistant import check,Unsupported,messages
        bad="[**Aquí, Lina deberá insertar la rama del derecho aplicable según la información proporcionada por el ciudadano.**]"
        with self.assertRaises(Unsupported) as ex:
            check(bad,0)
        self.assertEqual(ex.exception.reason,"plantilla")
        check("Fuente [1].",1)
        rows=[dict(text="Firmé como deudor solidario.",answer=bad,protocol=10)]
        history=str(messages("Original",{},rows,"¿Qué falta?",[],""))
        self.assertIn("deudor solidario",history)
        self.assertNotIn("insertar",history)

    def test_review_uses_only_declarations(self):
        from agents.contraste import review_request,validate
        from agents.assistant import Unsupported
        from types import SimpleNamespace
        old=[dict(text="Se corrigió el rol del firmante.",answer="Usted (como arrendatario)")]
        turn=SimpleNamespace(text="Ordena mi caso",document="",route=False)
        req,records=review_request(turn,old,{},[],"",None)
        self.assertNotIn("arrendatario",str(req))
        self.assertIn(old[0]["text"],records)
        for reason in ("hechos","gestion","plantilla"):
            with self.assertRaises(Unsupported):
                validate(dict(control=reason,ancla=""),records,False)
        with self.assertRaises(Unsupported):
            validate(dict(control="valido",ancla="contrato de arrendamiento"),records,True)
        with self.assertRaises(Unsupported) as ex:
            validate(dict(entrega="expediente",control="valido",ancla=""),records,False)
        self.assertEqual(ex.exception.reason,"control")
        self.assertEqual(req["format"]["required"],["control"])
        req,_=review_request(turn,old,{},[],"",{"title":"Firma"})
        self.assertIn("0",req["format"]["properties"]["frase"]["enum"])
        self.assertEqual(validate(dict(control="valido",ancla=old[0]["text"]),records,True),old[0]["text"])
