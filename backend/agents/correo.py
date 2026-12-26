"""Capacidades efímeras de Gmail por turno. Sin URLs, rutas ni IDs elegidos por el modelo."""
import base64
import io
import json
import re
from html.parser import HTMLParser
import httpx

MAX_FILE=5*1024*1024
MAIL={"buscar_correo","leer_correo","leer_adjunto"}
ID=re.compile(r"[a-zA-Z0-9_-]{1,1024}")


class Text(HTMLParser):
    def __init__(self):
        super().__init__()
        self.skip=0
        self.parts=[]

    def handle_starttag(self,tag,attrs):
        if tag in ("style","script","head"):
            self.skip+=1

    def handle_endtag(self,tag):
        if tag in ("style","script","head"):
            self.skip=max(0,self.skip-1)

    def handle_data(self,data):
        if not self.skip:
            self.parts.append(data)


def clean(text):
    return " ".join(text.split())


def parts(node,depth=0):
    if depth>12:
        return
    if node.get("filename") or not node.get("parts"):
        yield node
    else:
        for part in node["parts"]:
            yield from parts(part,depth+1)


def decoded(body,limit):
    data=body["data"]
    if len(data)>limit*4//3+8:
        raise ValueError
    raw=base64.urlsafe_b64decode(data+"="*(-len(data)%4))
    if len(raw)>limit:
        raise ValueError
    return raw


def extract_attachment(raw,name):
    if name.lower().endswith(".txt"):
        return raw.decode("utf-8-sig")
    if not raw.startswith(b"%PDF"):
        raise ValueError
    from pypdf import PdfReader
    reader=PdfReader(io.BytesIO(raw))
    if reader.is_encrypted or len(reader.pages)>40:
        raise ValueError
    out=[]
    for i,page in enumerate(reader.pages,1):
        text=clean(page.extract_text() or "")
        if text:
            out.append(f"Pág. {i} · {text[:12000]}")
    return "\n".join(out)


def excerpts(label,text,mid,kind):
    text=clean(text)
    if not text:
        return []
    spans=[(0,text[:1000])]
    if len(text)>1000:
        spans.append((max(1000,len(text)-1000),text[max(1000,len(text)-1000):]))
    return [{"tipo":kind,"source":label[:160],"text":fragment,"gmail_id":mid,
             "offset":offset,"partial":len(text)>2000} for offset,fragment in spans]


class Mailbox:
    def __init__(self,email,grant):
        self.email=email
        self.grant=grant
        self.ids={}
        self.opened=set()
        self.files={}
        self.used=set()
        self.searched=False
        self.notice=[]

    def menu(self):
        if not self.searched:
            return {"buscar_correo":"query: búsqueda Gmail concreta basada en la petición. Solo una búsqueda, usa un identificador preciso si lo tienes."}
        options={}
        unseen=[k for k in self.ids if k not in self.opened]
        if unseen:
            options["leer_correo"]="query: elige un código de correo entre "+", ".join(unseen)
        files=[k+" de "+v[3] for k,v in self.files.items() if k not in self.used]
        if files:
            options["leer_adjunto"]="query: solo el código A del archivo pertinente. Opciones: "+"; ".join(files)
        return options

    def get(self,path,**params):
        from api.routes.gmail import BASE, session
        if session(self.email) is not self.grant:
            raise PermissionError
        with httpx.Client(timeout=15,trust_env=False,follow_redirects=False) as client:
            with client.stream("GET",BASE+"/messages"+path,params=params,
                               headers={"Authorization":"Bearer "+self.grant["token"]}) as res:
                res.raise_for_status()
                body=bytearray()
                for piece in res.iter_bytes(65536):
                    body.extend(piece)
                    if len(body)>9*1024*1024:
                        raise ValueError
        return json.loads(body)

    def execute(self,tool,query):
        if tool not in self.menu():
            raise ValueError
        q=query.strip()
        if tool=="buscar_correo":
            self.searched=True
            if not re.search(r"\w{3}",q) or len(q)>180 or not q.isprintable():
                raise ValueError
            listing=self.get("",q=q,maxResults=6,includeSpamTrash="false",fields="messages(id),nextPageToken")
            hits=[]
            for row in listing.get("messages",[])[:6]:
                mid=row["id"]
                if not ID.fullmatch(mid):
                    continue
                meta=self.get("/"+mid,format="metadata",metadataHeaders=["From","Date","Subject"])
                headers={h["name"].lower():clean(h["value"]) for h in meta["payload"].get("headers",[])}
                key=f"M{len(self.ids)+1}"
                label=" · ".join(headers.get(k,"")[:75] for k in ("date","from","subject"))
                self.ids[key]=(mid,label)
                hits.append({"tipo":"encabezado Gmail","source":key,"text":label,"gmail_id":mid})
            self.notice.append(f"{len(hits)} mensajes localizados"+(" (hay más)" if listing.get("nextPageToken") else ""))
            return hits
        key=q.upper()
        if tool=="leer_correo":
            if key in self.opened or key not in self.ids:
                raise ValueError
            self.opened.add(key)
            mid,label=self.ids[key]
            msg=self.get("/"+mid,format="full")
            texts=[]
            names=[]
            for part in parts(msg["payload"]):
                name=clean(part.get("filename",""))
                typ=part.get("mimeType","")
                body=part.get("body",{})
                if name:
                    if (name.lower().endswith((".pdf",".txt")) and body.get("size",0)<=MAX_FILE
                            and len(self.files)<12 and ("data" in body or body.get("attachmentId"))):
                        ref=f"A{len(self.files)+1}"
                        self.files[ref]=(mid,name,body,key)
                        names.append(ref+" "+name[:80])
                    else:
                        names.append("Sin lectura: "+name[:60])
                elif typ in ("text/plain","text/html") and "data" in body:
                    value=decoded(body,1024*1024).decode("utf-8","replace")
                    if typ=="text/html":
                        parser=Text()
                        parser.feed(value)
                        value=" ".join(parser.parts)
                    texts.append((typ,value))
            text=" ".join(t for typ,t in texts if typ=="text/plain") or " ".join(t for _,t in texts)
            self.notice.append(f"{key} abierto · {len(names)} adjuntos")
            return excerpts(key+" · "+label,("Archivos: "+", ".join(names)+"\n" if names else "")+text,mid,"correo Gmail")
        if tool!="leer_adjunto" or key not in self.files or key in self.used:
            raise ValueError
        self.used.add(key)
        mid,name,body,parent=self.files[key]
        if "data" not in body:
            aid=body["attachmentId"]
            if not ID.fullmatch(aid):
                raise ValueError
            body=self.get("/"+mid+"/attachments/"+aid)
        text=extract_attachment(decoded(body,MAX_FILE),name)
        self.notice.append(key+(" leído" if text.strip() else " sin texto legible"))
        return excerpts(parent+" · "+key+" · "+name,text,mid,"archivo Gmail")
