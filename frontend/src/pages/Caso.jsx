import {readDraft, clearDraft} from './draft'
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
  const [workspace, setWorkspace] = useState(null)
  const [thread,setThread] = useState('')
  const [turns,setTurns] = useState([])
  const [draft,setDraft] = useState(readDraft(location.state?.draftId) || '')
  const [doc,setDoc] = useState(null)
  const [pending,setPending] = useState(null)
  const [error,setError] = useState('')
  const [busy,setBusy] = useState(true)
  const [ready,setReady] = useState(false)
  const [mail,setMail]=useState(null)
  const [useMail,setUseMail]=useState(false)
  const [mailBusy,setMailBusy]=useState(false)
  const [mailError,setMailError]=useState(new URLSearchParams(location.search).get('gmail')==='error'?'Google no completó la autorización. Comprueba que el permiso sea solo de lectura.':'')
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
    setMail(null);setUseMail(false)
    api('gmail/status',{signal:ctrl.signal}).then(r=>r.json()).then(data=>{
      if(!ctrl.signal.aborted)setMail(data)
    }).catch(()=>{if(!ctrl.signal.aborted)setMailError('Gmail no está disponible.')})
    setReady(false); setBusy(true); setTurns([]); setError(''); setDoc(null); setPending(null)
    setDraft(readDraft(location.state?.draftId) || '')
    ;(async()=>{
      try {
        const w = await (await api('workspace',{signal:ctrl.signal})).json()
        const id=requested??(readDraft(location.state?.draftId)?'':w.processes.at(-1)?.id||'')
        const history=id?await read(id,ctrl.signal):{turns:[]}
        if(ctrl.signal.aborted)return
        setWorkspace(w);setThread(id);setTurns(history.turns);setReady(true)
      } catch(e){ if(!ctrl.signal.aborted)setError(e.message) }
      finally {if(!ctrl.signal.aborted)setBusy(false)}
    })()
    return ()=>ctrl.abort()
  },[location.key,user.token])
  useEffect(()=>{ const box=scroll.current; if(box) box.scrollTop=box.scrollHeight },[turns,pending])
  function choose(id){
    if(!busy && (!(draft||doc)||window.confirm('¿Descartar el borrador sin enviar?')))
      navigate('/caso?actuacion='+encodeURIComponent(id))
  }
  async function mailAction(action,file) {
    if(busy||mailBusy)return
    if(action==='connect' && (draft||doc) && !window.confirm('Al abrir Google se perderá el borrador sin enviar. ¿Continuar?'))return
    setMailBusy(true);setMailError('');setUseMail(false)
    try {
      const body=new FormData()
      if(file)body.append('file',file)
      const result=await (await api('gmail/'+action,{method:action==='session'?'DELETE':'POST',...(file?{body}:{})})).json()
      if(action==='connect') {
        const url=new URL(result.url)
        if(url.origin!=='https://accounts.google.com')throw Error('Dirección de Google inesperada.')
        window.location.assign(url.href)
      }else setMail(await (await api('gmail/status')).json())
    }catch(e){setMailError(e.message)}
    finally{setMailBusy(false)}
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
    inFlight.current=true;setUseMail(false)
    let id=thread, created=false
    const request=crypto.randomUUID()
    setError('');setBusy(true);setPending({text,answer:'',source:'Preparando el turno…'})
    setDraft('')
    try {
      if(!id){
        const item={id:crypto.randomUUID(),title:text.slice(0,64),verification:'Por verificar'}
        const updated=await (await api('workspace',{...json('PUT',{...workspace,processes:[...workspace.processes,item]}),signal})).json()
        id=item.id;created=true;setThread(id);setWorkspace(updated)
      }
      let current={text,document:doc?.text||'',answer:'',request}
      const res=await api('chat/lina',{...json('POST',{thread:id,text,document:current.document,request,gmail:useMail,revision:turns.length}),signal})
      await stream(res,e=>{
        current={...current,...e,answer:current.answer+(e.delta||'')}
        if(!signal.aborted)setPending(current)
      })
      if(!signal.aborted){
        clearDraft();setTurns([...turns,current]);setDoc(null)
        if(created)navigate('/caso?actuacion='+encodeURIComponent(id),{replace:true})
      }
    }catch(e){
      if(signal.aborted)return
      setDraft(text);setError(e.message)
      if(id)try{
        const saved=await read(id,signal)
        setTurns(saved.turns)
        if(saved.turns.some(x=>x.request===request)){setDraft('');setDoc(null);setError('El turno ya quedó guardado.')}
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
      <div className="container-narrow" style={{marginBlock:'8px',fontSize:'0.86rem'}}>
        {mail && <details open={!!mail.configured || !!mailError}>
          <summary style={{cursor:'pointer'}}>Gmail · {mail.account||'Conectar en modo solo lectura'}</summary>
          <div style={{display:'flex',alignItems:'center',gap:12,flexWrap:'wrap',paddingBlock:8}}>
            {mail.account ? <>
              <label><input type="checkbox" disabled={busy||mailBusy} checked={useMail} onChange={e=>setUseMail(e.target.checked)}/> Permitir a Lina revisar Gmail solo para este mensaje</label>
              <button className="entry-chip" type="button" disabled={busy||mailBusy} onClick={()=>mailAction('session')}>Desconectar</button>
            </> : <>
              {mail.configured && <button type="button" className="entry-chip" disabled={busy||mailBusy} onClick={()=>mailAction('connect')}>Conectar con Google</button>}
              <label className="entry-chip" style={{cursor:'pointer'}}>{mail.configured?'Cambiar cliente OAuth':'Seleccionar JSON de escritorio de Google'}
                <input hidden type="file" accept=".json" disabled={busy||mailBusy} onChange={e=>{const file=e.target.files[0];e.target.value='';if(file)mailAction('client',file)}}/>
              </label>
            </>}
          </div>
          <small>Google autoriza lectura del buzón. Lina solo busca cuando lo permites. Los extractos consultados se guardan cifrados con la conversación. Desconectar termina el acceso local y conserva el historial.</small>
        </details>}
        {mailError && <p role="alert">{mailError}</p>}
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
                {t.hits?.length ? <details><summary>{t.source} · ver fuentes</summary>
                {t.hits.map((x,k)=><p key={k}>[{k+1}] {x.tipo} · {x.source} · {x.text} {x.partial && <small>Extracto parcial</small>} {x.gmail_id && /^[A-Za-z0-9_-]+$/.test(x.gmail_id) && <a target="_blank" rel="noreferrer" href={'https://mail.google.com/mail/u/0/#all/'+x.gmail_id}>Abrir en Gmail</a>}</p>)}</details> : t.source && <small>{t.source}</small>}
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
        Piloto local · Orientación preliminar. Gmail requiere autorización. Sin acceso directo a expedientes judiciales.
        <p>Consulta manual en <a href="https://consultaprocesos.ramajudicial.gov.co/" target="_blank" rel="noreferrer">Rama Judicial</a> o <a href="https://consulta-web.fiscalia.gov.co/" target="_blank" rel="noreferrer">Fiscalía</a>.</p>
      </div>
    </main>
  </div>
}
