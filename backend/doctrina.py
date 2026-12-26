"""Índice local de obras autorizadas. Importación manual, fuera del chat ciudadano."""
import argparse
import hashlib
import os
import re
import sqlite3
from pathlib import Path
from contextlib import closing


def index():
    root=Path(os.getenv("DEF_LINA_HOME",Path(os.getenv("LOCALAPPDATA",Path.home()))/"Defiendete"/"Lina02"))
    return Path(os.getenv("LINA_DOCTRINA",root/"doctrina.sqlite3"))


def ingest(path,title,author,edition):
    from pypdf import PdfReader
    if path.stat().st_size>100*1024*1024:
        raise ValueError("Máximo 100 MiB por obra")
    with path.open("rb") as f:
        digest=hashlib.file_digest(f,"sha256").hexdigest()
    pdf=PdfReader(path)
    if pdf.is_encrypted or len(pdf.pages)>1800:
        raise ValueError("PDF cifrado o mayor de 1800 páginas")
    dest=index()
    dest.parent.mkdir(parents=True,exist_ok=True)
    empty=0
    blocks=0
    with closing(sqlite3.connect(dest)) as db, db:
        db.execute("CREATE VIRTUAL TABLE IF NOT EXISTS passages USING fts5(book UNINDEXED,source UNINDEXED,body)")
        db.execute("BEGIN IMMEDIATE")
        if db.execute("SELECT 1 FROM passages WHERE book=? LIMIT 1",(digest,)).fetchone():
            raise ValueError("La obra ya está indexada")
        for number,page in enumerate(pdf.pages,1):
            text=" ".join((page.extract_text() or "").split())
            if not text:
                empty+=1
                continue
            label=f"PDF p. {number} · {title[:60]} · {author[:42]} · {edition[:25]}"
            for start in range(0,len(text),900):
                db.execute("INSERT INTO passages VALUES(?,?,?)",(digest,label,text[start:start+1050]))
                blocks+=1
        if not blocks:
            raise ValueError("Sin texto legible. Requiere OCR.")
    return {"paginas":len(pdf.pages),"sin_texto":empty,"fragmentos":blocks}


def lookup(query):
    terms=list(dict.fromkeys(re.findall(r"[^\W_]+",query.lower())))[:12]
    if not index().is_file() or not terms:
        return []
    expr=" OR ".join('"'+t+'"' for t in terms)
    with closing(sqlite3.connect(index().resolve().as_uri()+"?mode=ro",uri=True)) as db:
        rows=db.execute("SELECT source,body FROM passages WHERE passages MATCH ? ORDER BY rank LIMIT 4",(expr,))
        return [dict(source=name,text=body) for name,body in rows]


if __name__=="__main__":
    cli=argparse.ArgumentParser(description="Indexar un PDF de doctrina para todos los usuarios de Lina local")
    cli.add_argument("pdf",type=Path)
    for name in ("titulo","autor","edicion"):
        cli.add_argument("--"+name,required=True)
    args=cli.parse_args()
    print(ingest(args.pdf,args.titulo,args.autor,args.edicion))
