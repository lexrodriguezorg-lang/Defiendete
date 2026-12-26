import {readDraft, clearDraft} from './draft'
import { useState, useEffect, useRef } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { ArrowUp, Scale, Paperclip, Mail, FolderOpen, SquarePen, LogOut, Menu, X, BookOpen, ShieldCheck, Check, ChevronDown, MessageSquare } from 'lucide-react'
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
  const [retryMail,setRetryMail]=useState(false)
  const [needsMail,setNeedsMail]=useState(false)
  const [sendingMail,setSendingMail]=useState(false)
  const [mailBusy,setMailBusy]=useState(false)
  const [mailError,setMailError]=useState(new URLSearchParams(location.search).get('gmail')==='error'?'Google no completó la autorización. Comprueba que el permiso sea solo de lectura.':'')
  const fileInputRef = useRef(null)
  const scroll = useRef(null)
  const active = useRef(null)
  const inFlight = useRef(false)
  const [drawer,setDrawer]=useState(false)
  const [settings,setSettings]=useState(false)
  const dialog=useRef(null)
  const follow=useRef(true)
  useEffect(()=>{
    if(settings)dialog.current?.showModal()
    else dialog.current?.close()
  },[settings])
  useEffect(()=>{if(mailError)setSettings(true)},[mailError])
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
    setRetryMail(false);setNeedsMail(false);follow.current=true;setDrawer(false);setMail(null);setUseMail(false)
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
  useEffect(()=>{ const box=scroll.current; if(box && follow.current) box.scrollTop=box.scrollHeight },[turns,pending])
  useEffect(()=>{
    if(!mail || busy || mailBusy)return
    const ctrl=new AbortController()
    async function refresh(){
      if(document.hidden)return
      try{
        const state=await (await api('gmail/status',{signal:ctrl.signal})).json()
        if(ctrl.signal.aborted)return
        if(state.account!==mail.account){
          setUseMail(false)
          setMail(state)
          if(mail.account)setError('La conexión de Gmail cambió. Comprueba la cuenta antes de enviar.')
        }else if(state.configured!==mail.configured)setMail(state)
      }catch{if(!ctrl.signal.aborted){setUseMail(false);setMail({configured:mail.configured,account:null})}}
    }
    const timer=setInterval(refresh,30000)
    window.addEventListener('focus',refresh)
    return ()=>{ctrl.abort();clearInterval(timer);window.removeEventListener('focus',refresh)}
  },[mail,busy,mailBusy,user.token])
  function choose(id){
    if(!busy && !mailBusy && (!(draft||doc)||window.confirm('¿Descartar el borrador sin enviar?')))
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
  async function send(repeat=null,permit=false){
    const text=(repeat?.text??draft).trim()
    const authorized=!!repeat||useMail||permit
    if(authorized&&!mail?.account){setSettings(true);return}
    if(repeat&&(draft||doc))return
    if(!text || busy || mailBusy || !ready || inFlight.current)return
    const signal=active.current.signal
    follow.current=true;inFlight.current=true;setSendingMail(authorized);setRetryMail(false);setNeedsMail(false);setUseMail(false)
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
      const res=await api('chat/lina',{...json('POST',{thread:id,text,document:current.document,request,gmail:authorized,gmail_account:authorized?mail.account:null,revision:turns.length}),signal})
      await stream(res,e=>{
        current={...current,...e,answer:(e.reset?'':current.answer)+(e.delta||'')}
        if(!signal.aborted)setPending(current)
      })
      if(!signal.aborted){
        if(current.needs_gmail){
          setDraft(text);setNeedsMail(true)
          return
        }
        clearDraft();setTurns([...turns,current]);setDoc(null)
        if(created)navigate('/caso?actuacion='+encodeURIComponent(id),{replace:true})
      }
    }catch(e){
      if(signal.aborted)return
      setRetryMail(!authorized);setDraft(text);setError(e.message)
      if(authorized)try{
        const state=await (await api('gmail/status',{signal})).json()
        if(!signal.aborted)setMail(state)
      }catch{}
      if(id)try{
        const saved=await read(id,signal)
        setTurns(saved.turns)
        if(saved.turns.some(x=>x.request===request)){setDraft('');setDoc(null);setError('El turno ya quedó guardado.')}
      }catch{setReady(false)}
    }finally{
      inFlight.current=false
      if(!signal.aborted){setSendingMail(false);setBusy(false);setPending(null)}
    }
  }
  const inputProps={value:draft,onChange:e=>{setNeedsMail(false);setRetryMail(false);setDraft(e.target.value)},maxLength:4500,disabled:busy||!ready,
    onKeyDown:e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();send()}}}
  const locked=busy||!ready||mailBusy
  const gmail=mail?.account
  const mailActive=sendingMail||useMail
  const mailLabel=sendingMail?'Gmail en uso':useMail?'Gmail activo':gmail?'Usar Gmail':mail?.configured?'Reconectar Gmail':'Conectar Gmail'
  return <div className="ln" onKeyDown={e=>{if(e.key==='Escape')setDrawer(false)}}>
    {drawer && <button aria-label="Cerrar historial" className="ln-shade" onClick={()=>setDrawer(false)}/>}
    <aside className={drawer?'ln-open':''}>
      <div className="ln-brand"><Link to="/"><Logo size={33}/></Link>
        <button className="ln-mobile" aria-label="Cerrar menú" onClick={()=>setDrawer(false)}><X/></button></div>
      <button className="ln-new" disabled={locked} onClick={()=>choose('')}><SquarePen/>Nueva consulta</button>
      <Link to="/dashboard/usuario"><FolderOpen/>Mi expediente</Link>
      <h2>Consultas recientes</h2>
      <nav aria-label="Consultas recientes">
        {workspace?.processes.slice().reverse().map(p=><button key={p.id} disabled={locked}
          aria-current={thread===p.id?'page':undefined} title={p.title} onClick={()=>choose(p.id)}>
          <MessageSquare/><span>{p.title}</span></button>)}
      </nav>
      <footer>
        <button disabled={mailBusy} onClick={()=>{setDrawer(false);setSettings(true)}}><GmailMark connected={!!gmail}/>Gmail
          <small>{gmail?'Conectado':'Conectar'}</small></button>
        <button onClick={logout}><LogOut/>Cerrar sesión</button>
      </footer>
    </aside>
    <main>
      <header>
        <button className="ln-mobile" onClick={()=>setDrawer(true)} aria-label="Abrir historial"><Menu/></button>
        <b>Lina</b><span>Primera atención</span>
        <button className="ln-info" onClick={()=>setSettings(true)} aria-label="Privacidad, Gmail y consultas oficiales">
          <ShieldCheck/><span>Consulta privada</span><ChevronDown/></button>
        <button className="ln-mobile" disabled={locked} onClick={()=>choose('')} aria-label="Nueva consulta"><SquarePen/></button>
      </header>
      <div className="ln-scroll" ref={scroll} onScroll={e=>{const el=e.currentTarget;follow.current=el.scrollHeight-el.scrollTop-el.clientHeight<90}}>
        <div className="ln-column">
          {entry && <div className="ln-welcome"><Scale/>
            <h1>{busy?'Abriendo tu consulta…':'¿Qué te preocupa hoy?'}</h1>
            <p>Cuéntame qué pasó, con tus propias palabras.</p>
          </div>}
          {[...turns,...(pending?[pending]:[])].map((t,i)=><article key={i}>
            <div className="ln-own">{t.text}
              {t.document && <details><summary>Documento aportado</summary>{t.document}</details>}</div>
            <div className="ln-answer"><span className="ln-symbol"><Scale/></span>
              <div><strong>Lina</strong>
                {t.excluded && <p className="ln-alert">Esta respuesta se excluyó del contexto por una atribución dudosa.</p>}
                {t.mail_status && <small style={{display:"block"}}>{t.mail_status}</small>}
                {t.unverified_mail?<details className="ln-alert"><summary>Lectura sin verificar · Ver respuesta anterior</summary>
                  <p>Solo se conservaron encabezados. Esta interpretación quedó fuera del contexto.</p>
                  <Reply text={t.answer}/></details>:t.evidence_only?null:t.answer?<Reply text={t.answer}/>:<p className="ln-muted" role="status">{t.progress||'Preparando la respuesta…'}</p>}
                {t.hits?.length ? <details className="ln-sources" open={t.evidence_only||undefined}><summary><BookOpen/>{[...new Set(t.hits.map(x=>x.tipo==='declaración'?'Historial de la consulta':x.tipo))].join(' · ')} ({t.hits.length})<ChevronDown/></summary>
                  <small>{t.source}</small>
                  {t.hits.map((x,k)=><section key={k}><strong>[{k+1}] {x.tipo} · {x.source}</strong>
                    <p>{x.text}</p>{x.partial && <small>Extracto parcial · </small>}
                    {x.gmail_id && /^[A-Za-z0-9_-]+$/.test(x.gmail_id) && <a target="_blank" rel="noreferrer"
                      href={'https://mail.google.com/mail/u/'+(gmail?'?authuser='+encodeURIComponent(gmail):'0/')+'#all/'+x.gmail_id}>Abrir en Gmail</a>}</section>)}
                </details>:!t.mail_status && t.source && <small>{t.source}</small>}
                {gmail && i===turns.length-1 && !pending && !draft && !doc && !t.document && !t.mail_status &&
                  <button className="ln-review" disabled={locked} onClick={()=>send(t)}
                    title="Enviar de nuevo esta pregunta y permitir una búsqueda de solo lectura">
                    <GmailMark connected/>Revisar en Gmail · solo esta vez</button>}
              </div>
            </div>
          </article>)}
        </div>
      </div>
      <div className="ln-column ln-bottom">
        {error && <div role="alert" className="ln-alert">{error}
          {retryMail && gmail && ready && draft.trim() && !useMail &&
            <button className="ln-review" disabled={locked} onClick={()=>send(null,true)}><GmailMark connected/>Enviar con Gmail · solo esta vez</button>}
          <button onClick={()=>ready?setError(''):window.location.reload()}>{ready?'Cerrar':'Recargar'}</button></div>}
        {needsMail && <div className="ln-permission" role="status">
          <span>Lina solicita acceso de solo lectura para esta pregunta. Aún no ha consultado Gmail.</span>
          <button className="ln-review" disabled={locked} onClick={()=>{
            if(!gmail){setSettings(true);return}
            send(null,true)
          }}>{gmail?'Autorizar y revisar ahora':'Conectar Gmail'}</button>
          <button onClick={()=>{setNeedsMail(false);setUseMail(false)}}>Ahora no</button>
        </div>}
        <div className="ln-compose">
          {doc && <details><summary>Documento adjunto {doc.partial?'· parcial':''}</summary>
            <p>{doc.text}</p><button disabled={busy} onClick={()=>setDoc(null)}>Quitar archivo</button></details>}
          <textarea rows={1} placeholder="Escribe a Lina…" aria-label="Mensaje para Lina" {...inputProps}/>
          <div className="ln-tools">
            <button disabled={locked} onClick={()=>fileInputRef.current?.click()} aria-label="Adjuntar PDF o TXT" title="Adjuntar PDF o TXT"><Paperclip/><span>Adjuntar</span></button>
            <input ref={fileInputRef} type="file" accept=".txt,.pdf" hidden onChange={attach}/>
            <button className="ln-gmail" data-connected={!!gmail} disabled={locked||!mail} aria-pressed={mailActive}
              onClick={()=>{setNeedsMail(false);gmail?setUseMail(!useMail):setSettings(true)}}
              title={gmail?(useMail?'Desactivar para este envío':'Activar solo para este mensaje'):'Configurar Gmail'}>
              <GmailMark connected={!!gmail}/>{mailLabel}{mailActive && <Check/>}</button>
            <button className="ln-send" aria-label={useMail?'Enviar y revisar Gmail':'Enviar mensaje'} disabled={locked||!draft.trim()} onClick={()=>send()}><ArrowUp/></button>
          </div>
        </div>
        <small role="status">{sendingMail?'Gmail autorizado para este envío':useMail?'Solo lectura para este mensaje · '+gmail:gmail?'Este mensaje se enviará sin Gmail. Pulsa Usar Gmail para activarlo.':'Orientación preliminar de Lina · Verifica las fuentes'}</small>
      </div>
    </main>
    <dialog ref={dialog} onCancel={()=>setSettings(false)} aria-labelledby="ln-settings">
      <button className="ln-close" aria-label="Cerrar" onClick={()=>setSettings(false)}><X/></button>
      <h2 id="ln-settings">Gmail y privacidad</h2>
      {mailError && <p role="alert" className="ln-alert">{mailError}</p>}
      <p>{gmail||'Vincula una cuenta para consultar mensajes y adjuntos.'}</p>
      <p>Google permite leer el buzón. Activa Gmail junto a tu mensaje para autorizar una sola consulta. Los extractos se guardan cifrados con la conversación y se conservan al desconectar.</p>
      {gmail?<button disabled={busy||mailBusy} onClick={()=>mailAction('session')}>Desconectar Gmail</button>:<>
        {mail?.configured && <button disabled={locked} onClick={()=>mailAction('connect')}>Conectar con Google</button>}
        <label>{mail?.configured?'Cambiar cliente OAuth':'Seleccionar JSON de escritorio de Google'}
          <input type="file" accept=".json" disabled={locked} onChange={e=>{const f=e.target.files[0];e.target.value='';if(f)mailAction('client',f)}}/>
        </label></>}
      <h3>Consultas oficiales</h3>
      <p>Lina no accede directamente a expedientes judiciales.</p>
      <a href="https://consultaprocesos.ramajudicial.gov.co/" target="_blank" rel="noreferrer">Rama Judicial</a> · <a href="https://consulta-web.fiscalia.gov.co/" target="_blank" rel="noreferrer">Fiscalía</a>
    </dialog>
  </div>
}

function GmailMark({connected}){
  if(!connected)return <Mail/>
  return <svg className="ln-mark" aria-hidden="true" viewBox="0 0 24 18" fill="none" strokeWidth="4.5" strokeLinejoin="round">
    <path stroke="#4285f4" d="M2.5 17V4"/><path stroke="#159447" d="M21.5 17V4"/>
    <path stroke="#db3830" d="M2.5 3L12 10L21.5 3"/><path stroke="#f6b704" d="M19 5L22 3"/>
  </svg>
}

function Reply({text}){
  return text.split(/\n+/).map((line,i)=>{
    if(line.startsWith('«'))return <blockquote key={i}>{line}</blockquote>
    const content=line.trim().replace(/^#{1,6}\s+/,'').replace(/^[-*]\s+/,'• ')
    return content?<p key={i}>{content.split(/(\*\*[^*]+\*\*)/g).map((s,j)=>j%2?<strong key={j}>{s.slice(2,-2)}</strong>:s)}</p>:null
  })
}
