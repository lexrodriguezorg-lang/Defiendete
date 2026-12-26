import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

import evaluar


class Estructura(unittest.TestCase):
    def test_secuencia(self):
        self.assertEqual(len(evaluar.ORDER),17)
        self.assertEqual(len(set(evaluar.IDS)),17)
        self.assertEqual(evaluar.IDS[8],"F7")
        self.assertEqual(evaluar.IDS[14],"F13")
        self.assertEqual(evaluar.ORDER[15:],[(1,"fondo"),(0,"otro")])
        self.assertEqual(len(evaluar.EXTRA),4)

    def test_marcador(self):
        self.assertIsNotNone(evaluar.TAG.fullmatch("cedro-A456bF"))
        self.assertIsNone(evaluar.TAG.fullmatch("cedro-XX"))

    def test_corte(self):
        with TemporaryDirectory() as tmp:
            path=Path(tmp)/"parcial.jsonl"
            for raw in ("",json.dumps({"inventario":[]}),"{"):
                path.write_text(raw,encoding="utf-8")
                with self.assertRaises(ValueError):
                    evaluar.report(path)

    def test_contrato_distinto(self):
        with TemporaryDirectory() as tmp:
            p=Path(tmp)/next(iter(evaluar.BLOBS))
            p.parent.mkdir()
            p.write_bytes(b"")
            with self.assertRaises(ValueError):
                evaluar.contract(Path(tmp))


if __name__=="__main__":
    unittest.main()
