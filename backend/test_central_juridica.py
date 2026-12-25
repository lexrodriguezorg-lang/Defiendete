import unittest,tempfile,sqlite3,hashlib
from pathlib import Path
from contextlib import closing
from central_juridica import Central
class Tests(unittest.TestCase):
 def test_local(self):
  with tempfile.TemporaryDirectory() as d:
   p=Path(d); root=p/'fuentes/legalize-co/co';root.mkdir(parents=True);raw=b'# Articulo 422\nobligacion expresa';(root/'LEY-1564-2012.md').write_bytes(raw)
   with closing(sqlite3.connect(p/'biblioteca_juridica.sqlite3')) as c,c:
    c.executescript('CREATE TABLE normas(archivo,sha256); CREATE TABLE revisiones_normativas(archivo,estado,fundamento,fuente); CREATE VIRTUAL TABLE buscador USING fts5(archivo,contenido);');c.execute('INSERT INTO normas VALUES (?,?)',('LEY-1564-2012.md',hashlib.sha256(raw).hexdigest()));c.execute('INSERT INTO buscador VALUES (?,?)',('LEY-1564-2012.md',raw.decode()))
   a=Central(p);self.assertEqual(a.article('LEY-1564-2012','422')['estado'],'no_verificada');self.assertEqual(len(a.search('obligacion')),1)
   with self.assertRaises(ValueError):a.article('../x','422')
   (root/'LEY-1564-2012.md').write_text('changed')
   with self.assertRaises(ValueError):a.article('LEY-1564-2012','422')
if __name__=='__main__':unittest.main()
