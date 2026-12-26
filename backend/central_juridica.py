"""Consulta local de solo lectura; no certifica vigencia ni usa servicios externos."""
import re, sqlite3, hashlib
from pathlib import Path
from contextlib import closing
BASE=Path(__file__).resolve().parent
HEAD=re.compile(r'^#{1,6}\s*\**\s*art[ií]culo\s+(\d+[a-z]?)\b',re.I|re.M)
BLOCK={'inexequible','derogada','derogado','nula','nulo','suspendida','suspendido','revocada','revocado'}
class Central:
 def __init__(self,base=BASE): self.base=Path(base)
 def connect(self):
  c=sqlite3.connect((self.base/'biblioteca_juridica.sqlite3').resolve().as_uri()+'?mode=ro',uri=True);c.row_factory=sqlite3.Row;return c
 def search(self,q,limit=5,*,precise=False):
  words=list(dict.fromkeys(re.findall(r'\w+',q.lower())))[:12]
  words=[w for w in words if (len(w)>2 or w.isdigit()) and w not in {'que','para','como','del','los','las','una','por','con','tengo','puedo','sobre'}]
  if not words:return []
  expression=' OR '.join('"'+w+'"' for w in words)
  if precise:
   terms=re.findall(r'\w+',q.lower())[:12]
   expression='"'+' '.join(terms)+'"' if len(terms)<=2 else 'NEAR('+' '.join('"'+w+'"' for w in words)+', 10)'
  with closing(self.connect()) as c:
   rows=c.execute('''SELECT b.archivo, snippet(buscador,1,'','',' … ',70) fragmento, r.estado, r.fundamento,r.fuente FROM buscador b JOIN normas n ON n.archivo=b.archivo LEFT JOIN revisiones_normativas r ON r.archivo=b.archivo WHERE buscador MATCH ? ORDER BY bm25(buscador) LIMIT 30''',(expression,)).fetchall()
  return [{**dict(r),'estado':r['estado'] or 'no_verificada','tipo_evidencia':'fragmento_no_certificado'} for r in rows if (r['estado'] or '').lower() not in BLOCK][:max(1,min(limit,10))]
 def article(self,n,a):
  n=n.upper();a=str(a).upper()
  if not re.fullmatch(r'(?:LEY|DECRETO|ACTO-LEGISLATIVO)-\d+-\d{4}',n) or not re.fullmatch(r'\d+[A-Z]?',a):raise ValueError('Referencia inválida')
  name=n+'.md'
  with closing(self.connect()) as c:
   r=c.execute('SELECT n.sha256,r.estado,r.fundamento,r.fuente FROM normas n LEFT JOIN revisiones_normativas r ON r.archivo=n.archivo WHERE n.archivo=?',(name,)).fetchone()
  if not r:raise ValueError('Norma no indexada')
  meta={**dict(r),'estado':r['estado'] or 'no_verificada','id':n+' '+a}
  if meta['estado'].lower() in BLOCK:return {**meta,'texto':None}
  root=(self.base/'fuentes/legalize-co/co').resolve();p=(root/name).resolve()
  if p.parent!=root:raise ValueError('Ruta no permitida')
  raw=p.read_bytes()
  if hashlib.sha256(raw).hexdigest()!=r['sha256']:raise ValueError('Archivo distinto del indexado')
  s=raw.decode('utf-8-sig');ms=list(HEAD.finditer(s));hits=[s[m.start():ms[i+1].start() if i+1<len(ms) else len(s)].strip() for i,m in enumerate(ms) if m[1].upper()==a]
  if len(hits)!=1:raise ValueError('Artículo ausente o ambiguo')
  return {**meta,'texto':hits[0],'tipo_evidencia':'texto_local_no_certificado'}
