import unittest,json
from fidelidad import extract,totals
class Tests(unittest.TestCase):
 def run_extract(self,text): return extract([dict(id='a',kind='documento_aportado',content=json.dumps([dict(page=1,text=text)]))])
 def test_amount(self):
  r=self.run_extract('$16’720.033,oo MDA. LEGAL por concepto de cuotas de capital vencidas y no pagadas'); self.assertEqual(r['hallazgos'][0]['valor'],16720033)
 def test_no_invention(self): self.assertEqual(self.run_extract('pagos realizados 150 euros')['hallazgos'],[])
 def test_plan(self): self.assertIn('plan_amortizacion',self.run_extract('PLAN DE PAGOS CREDITO')['paginas'][0]['tipos'])
 def test_empty(self): self.assertTrue(self.run_extract('')['paginas'][0]['sin_texto'])
 def test_incomplete_total(self): self.assertEqual(totals(self.run_extract('$1.000 MDA. LEGAL por concepto de capital acelerado')), {})
