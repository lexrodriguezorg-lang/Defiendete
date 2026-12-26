"""Biblioteca jurídica local, exclusivamente de lectura."""
import os, json, re, socket, httpx
from pathlib import Path
from functools import lru_cache

from config import get_settings
from central_juridica import Central
from rag.intent import normalize, query, relevant

@lru_cache(maxsize=1)
def locate():
    if os.getenv("LINA_BIBLIOTECA"):
        return Path(os.environ["LINA_BIBLIOTECA"])
    if os.name != "nt":
        return None
    paths = set()
    for root in [Path(r"D:\InteligenciaArtificial"), Path(r"D:\DefiendeteDemo")]:
        for base, dirs, files in os.walk(root):
            dirs[:] = [d for d in dirs if d.lower() not in {
                "modelos","node_modules","expedientes_privados","fuentes",".git",".venv","venv","__pycache__","site-packages"}
                and len(Path(base).relative_to(root).parts)<5]
            if "biblioteca_juridica.sqlite3" in files:
                paths.add(Path(base)/"biblioteca_juridica.sqlite3")
    if len(paths)==1: return paths.pop()
    if len(paths)>1: raise ValueError("multiple")
    idx=Path(r"D:\InteligenciaArtificial\Conocimiento\lina_indice_v1.json")
    return idx if idx.is_file() else None

def qdrant():
    s=get_settings()
    if s.qdrant_host not in ("127.0.0.1","localhost") or s.embedding_provider!="local":
        return False
    try:
        with socket.create_connection(("127.0.0.1",s.qdrant_port),timeout=.35):
            return True
    except OSError:
        return False

def scroll():
    name=get_settings().qdrant_collection
    if not re.fullmatch("[A-Za-z0-9_-]+",name): raise ValueError
    path=f"http://127.0.0.1:6333/collections/{name}/points/scroll"
    args={"with_payload":True,"with_vector":False,"limit":200}
    data=[]
    with httpx.Client(trust_env=False,timeout=2) as client:
        for _ in range(10):
            result=client.post(path,json=args).raise_for_status().json()["result"]
            for point in result["points"]:
                m=point["payload"]
                label=" ".join(str(m.get(k) or "") for k in ("tipo","numero","año","titulo","articulo")).strip()
                data.append((label or "Pasaje local",str(m.get("text",""))[:1500]))
            offset=result.get("next_page_offset")
            if offset is None: break
            args["offset"]=offset
    return data, offset is not None

def rank(q,items):
    words=set(re.findall(r"\w+",normalize(q)))-{"sobre","tengo","puedo","estoy","quiero","donde","cuando"}
    ranked=sorted(((len(words.intersection(re.findall(r"\w+",normalize(n+" "+t[:780])))),n,t)
                   for n,t in items),reverse=True)
    return [(n,t) for score,n,t in ranked[:3] if score]

@lru_cache(maxsize=1)
def index(path, stamp):
    if path.stat().st_size>96*1024*1024: raise ValueError
    return [(str(x["source"])[:150], x["text"][:1500]) for x in
            json.loads(path.read_text(encoding="utf-8-sig"))["items"]]

def search(q, *, precise=False):
    try:
        p=locate()
    except ValueError:
        return "Varias bibliotecas detectadas. Elige una en la configuración", []
    try:
        if p and p.is_file() and p.suffix==".sqlite3":
            source="Biblioteca SQLite"
            rows=Central(p.parent).search(q,limit=3,precise=precise)
            hits=[(x['archivo'],x['fragmento']) for x in rows]
        elif p and p.is_file() and p.suffix==".json":
            source="Índice local · búsqueda por palabras"
            hits=rank(q,index(p,p.stat().st_mtime_ns))
        elif p:
            return "Archivo local no disponible", []
        elif qdrant():
            items,partial=scroll()
            source="Qdrant local · por palabras"+(" · primeros 2000" if partial else "")
            hits=rank(q,items)
        else:
            return "Biblioteca local sin conectar", []
        results=[{"source":str(n)[:160],"text":t[:780]} for n,t in hits if t and t.strip()]
        if precise and source!="Biblioteca SQLite":
            results=[h for h in results if relevant(q,h)]
        return source+(" · sin coincidencias" if not results else " · "+str(len(results))+" fragmentos"),results
    except Exception as e:
        return "Biblioteca no disponible ("+type(e).__name__+")", []


def retrieve(text, previous):
    """Compatibilidad histórica 02. Fuera de la ruta de conversación."""
    q = query(text, previous)
    if not q:
        return "", []
    source, hits = search(q)
    selected = [hit for hit in hits if relevant(q,hit)]
    if hits:
        source = source.rsplit(" · ",1)[0] + (
            f" · {len(selected)} fragmentos" if selected else " · sin coincidencias suficientes")
    return source, selected
