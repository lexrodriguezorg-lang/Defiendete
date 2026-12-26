import {activeDraftId, readDraft, updateDraft, clearDraft} from './draft'
import { useState, useEffect, useRef } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { ArrowRight, Scale, Paperclip } from 'lucide-react'
import Logo from '../components/ui/Logo'
import { stream } from './linaStream'
import './Caso.css'

export default function Caso() {
  const { user, logout } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const requested = new URLSearchParams(location.search).get('actuacion')
  const owner = user.email || user.id
  const draftId = location.state?.draftId || activeDraftId(owner)
  const [workspace, setWorkspace] = useState(null)
  const [thread,setThread] = useState('')
  const [turns,setTurns] = useState([])
  const [draft,setDraft] = useState(readDraft(draftId, owner) || '')
  const [doc,setDoc] = useState(null)
  const [pending,setPending] = useState(null)
  const [error,setError] = useState('')
  const [busy,setBusy] = useState(true)
  const [ready,setReady] = useState(false)
  const fileInputRef = useRef(null)
  const scroll = useRef(null)
  const active = useRef(null)
  const inFlight = useRef(false)
  const card = workspace?.processes.find(p=>p.id===thread)
  const entry = !turns.length && !pending
  async function api(path,opts={}) {
    const res=await fetch('/api/'+path,{...opts,headers:{Authorization:'Bearer '+user.token,...opts.headers}})
    if (res.status===401) logout()
    if (!res.ok) {
      const detail=(await res.json().catch(()=>({}))).detail
      throw Error(typeof detail==='string'?detail:'Error '+res.status+'. Revisa los datos o vuelve a abrir Defiéndete.')
    }
    return res
  }
  const json=(method,body)=>({method,body:JSON.stringify(body),headers:{'Content-Type':'application/json'}})
  const read=async(id,signal)=>(await api('chat/lina?thread='+encodeURIComponent(id),{signal})).json()
  useEffect(()=>{
    const ctrl=new AbortController()
    active.current=ctrl
    setReady(false); setBusy(true); setTurns([]); setError(''); setDoc(null); setPending(null)
    setDraft(readDraft(draftId, owner) || '')
    ;(async()=>{
      try {
        const w = await (await api('workspace',{signal:ctrl.signal})).json()
        const id=requested??(readDraft(draftId, owner)?'':w.processes.at(-1)?.id||'')
        const history=id?await read(id,ctrl.signal):{turns:[]}
        if(ctrl.signal.aborted)return
        setWorkspace(w);setThread(id);setTurns(history.turns);setReady(true)
      } catch(e){ if(!ctrl.signal.aborted)setError(e.message) }
      finally {if(!ctrl.signal.aborted)setBusy(false)}
    })()
    return ()=>ctrl.abort()
  },[location.key,user.token])
  useEffect(()=>{
    if(draftId && ready) updateDraft(draftId, draft, owner)
  },[draft, draftId, owner, ready])
  useEffect(()=>{ const box=scroll.current; if(box) box.scrollTop=box.scrollHeight },[turns,pending])
  function choose(id){
    if(!busy && (!(draft||doc)||window.confirm('¿Descartar el borrador sin enviar?'))){
      if(draft||doc) clearDraft(draftId, owner)
      navigate('/caso?actuacion='+encodeURIComponent(id))
    }
  }
  async function attach(e) {
    const file=e.target.files[0];e.target.value=''
    if(!file||busy)return
    if(file.size>5242880){setError('El archivo supera 5 MB.');return}
    const body=new FormData();body.append('file',file)
    setBusy(true);setError('');setDoc(null)
    try {setDoc(await (await api('chat/extract',{method:'POST',body,signal:active.current.signal})).json())}
    catch(e){setError(e.message)}
    finally{setBusy(false)}
  }
  async function send(){
    const text=draft.trim()
    if(!text || busy || !ready || inFlight.current)return
    const signal=active.current.signal
    inFlight.current=true
    let id=thread, created=false
    const request=crypto.randomUUID()
    setError('');setBusy(true);setPending({text,answer:'',source:'Preparando el turno…'})
    try {
      if(!id){
        const item={id:crypto.randomUUID(),title:text.slice(0,64),verification:'Por verificar'}
        const updated=await (await api('workspace',{...json('PUT',{...workspace,processes:[...workspace.processes,item]}),signal})).json()
        id=item.id;created=true;setThread(id);setWorkspace(updated)
      }
      let current={text,document:doc?.text||'',answer:'',request}
      const res=await api('chat/lina',{...json('POST',{thread:id,text,document:current.document,request,revision:turns.length}),signal})
      await stream(res,e=>{
        current={...current,...e,answer:current.answer+(e.delta||'')}
        if(!signal.aborted)setPending(current)
      })
      if(!signal.aborted){
        clearDraft(draftId, owner);setDraft('');setTurns([...turns,current]);setDoc(null)
        if(created)navigate('/caso?actuacion='+encodeURIComponent(id),{replace:true})
      }
    }catch(e){
      if(signal.aborted)return
      setDraft(text);setError(e.message)
      if(id)try{
        const saved=await read(id,signal)
        setTurns(saved.turns)
        if(saved.turns.some(x=>x.request===request)){clearDraft(draftId, owner);setDraft('');setDoc(null);setError('El turno ya quedó guardado.')}
      }catch{setReady(false)}
    }finally{
      inFlight.current=false
      if(!signal.aborted){setBusy(false);setPending(null)}
    }
  }
  const inputProps={value:draft,onChange:e=>setDraft(e.target.value),maxLength:4500,disabled:busy||!ready,
    onKeyDown:e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();send()}}}
  const attachment=<>
    <button type="button" className="entry-chip" disabled={busy||!ready} onClick={()=>fileInputRef.current?.click()}>
      <Paperclip size={14}/> Adjuntar PDF o TXT
    </button>
    <input ref={fileInputRef} type="file" accept=".txt,.pdf" hidden onChange={attach}/>
    {doc && <details><summary>Texto a enviar {doc.partial?'· solo los primeros 96000 caracteres':''}</summary>
      <p className="chat-text">{doc.text}</p><button className="entry-chip" disabled={busy} onClick={()=>setDoc(null)}>Quitar</button></details>}
  </>
  return <div className="caso-page">
    <header className="caso-header">
      <div className="container caso-header__inner">
        <Link to="/"><Logo size={32} showText /></Link>
        <Link to="/dashboard/usuario">Mi expediente</Link>
        <button className="entry-chip" onClick={logout}>Salir</button>
      </div>
    </header>
    <main className="caso-main">
      <div className="container-narrow lina-controls">
        <select aria-label="Conversación" value={thread} disabled={busy} onChange={e=>choose(e.target.value)}>
          <option value="">Nueva consulta</option>
          {workspace?.processes.map(p=><option key={p.id} value={p.id}>{p.title}</option>)}
        </select>
        {thread && <button className="entry-chip" disabled={busy} onClick={()=>choose('')}>+ Nueva consulta</button>}
      </div>
      {error && <div className="container-narrow auth-error" role="alert">{error} <button onClick={()=>window.location.reload()}>Recargar</button></div>}
      {entry ? <div className="caso-entry container-narrow animate-fade-up">
        <div className="entry-header">
          <h1 className="entry-title">{card?.title||'Defiéndete está contigo'}</h1>
          <p className="entry-subtitle">{busy?'Preparando la consulta…':'Cuéntale a Lina qué necesitas resolver'}</p>
        </div>
        <div className="entry-textarea-wrap">
          <textarea className="entry-textarea" placeholder="Describe tu situación con tus propias palabras…" rows={6} {...inputProps}/>
        </div>
        <div>{attachment}</div>
        <button className="btn-cta btn-cta--full entry-btn" disabled={!ready||busy||!draft.trim()} onClick={send}>
          Conversar con Lina <ArrowRight size={18}/></button>
      </div> : <div className="caso-chat container-narrow animate-fade-up">
        <div className="caso-chat__header"><div className="chat-header-content">
          <span className="section-tag">Lina · Primera atención</span>
          <h1>{card?.title||'Nueva consulta'}</h1>
        </div></div>
        <div className="chat-messages" ref={scroll}>
          {[...turns,...(pending?[pending]:[])].map((t,i)=><div key={i} className="lina-turn">
            <div className="chat-bubble chat-bubble--user"><div className="chat-text">{t.text}
              {t.document && <details><summary>Extracto aportado</summary>{t.document}</details>}</div></div>
            <div className="chat-bubble chat-bubble--assistant">
              <div className="chat-avatar"><Scale size={12}/></div>
              <div className="chat-text">{t.excluded && <strong role="note">Respuesta anterior con una atribución dudosa. Se excluyó del contexto de Lina.<br/></strong>}
                {t.answer||'Generando…'}
                {t.hits?.length ? <details><summary>{t.source} · vigencia sin verificar</summary>
                {t.hits.map((x,k)=><p key={k}>[{k+1}] {x.source} · {x.text}</p>)}</details> : t.source && <small>{t.source}</small>}
                {t.windowed&&<small>El modelo recibió una selección del historial.</small>}
              </div>
            </div>
          </div>)}
        </div>
        <div className="chat-input-wrap">
          <textarea className="chat-input" rows={2} placeholder="Escribe aquí… (Mayús + Enter para otra línea)" {...inputProps}/>
          <button className="chat-send-btn" disabled={!ready||busy||!draft.trim()} aria-label="Enviar mensaje" onClick={send}><ArrowRight size={16}/></button>
        </div>
        <div>{attachment}</div>
      </div>}
      <div className="container-narrow caso-disclaimer">
        Piloto local · Usa datos ficticios. Orientación preliminar. Sin consultas externas automáticas.
        <p>Consulta manual en <a href="https://consultaprocesos.ramajudicial.gov.co/" target="_blank" rel="noreferrer">Rama Judicial</a> o <a href="https://consulta-web.fiscalia.gov.co/" target="_blank" rel="noreferrer">Fiscalía</a>.</p>
      </div>
    </main>
  </div>
}
