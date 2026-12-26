"""Solo metadatos técnicos de versiones de Lina, sin documentos de ciudadanos."""
import hashlib
import os
import re
from pathlib import Path


def inventory():
    if os.name!="nt":
        return []
    roots=[Path(r"D:\InteligenciaArtificial"),Path(r"D:\DefiendeteDemo"),Path(r"D:\Descargas")]
    allowed=re.compile(r"(Modelfile|lina[_-].*\.py|biblioteca_juridica.sqlite3|lina_indice_v1.json|"
                       r"central_juridica.py|memoria06.py|servicios07.py|fidelidad.py|"
                       r"(?:Defiendete-)?Lina[-_].*\.zip|Defiendete-Central-RC1.zip)",re.I)
    items=[]
    for root in roots:
        for base,dirs,files in os.walk(root):
            folder=Path(base)
            depth=len(folder.relative_to(root).parts)
            dirs[:]=[d for d in dirs if depth<7 and not d.startswith(".")
                     and d.lower() not in {"node_modules","site-packages","venv","expedientes_privados",
                        "private-data","fuentes","blobs","__pycache__"}
                     and (root.name!="Descargas" or depth or re.match("lina|defiendete",d,re.I))
                     and not (folder/d).is_junction() and not (folder/d).is_symlink()]
            for name in files:
                if not allowed.fullmatch(name):
                    continue
                path=folder/name
                if path.is_symlink() or (name.lower()=="modelfile" and "lina" not in str(folder).lower()):
                    continue
                try:
                    size=path.stat().st_size
                    row=dict(file=str(path),bytes=size)
                    if size<2_000_000 and (name.lower()=="modelfile" or name.endswith(".py")):
                        row["sha256"]=hashlib.sha256(path.read_bytes()).hexdigest()
                    items.append(row)
                except OSError:
                    continue
                if len(items)>=150:
                    return items
    return items
