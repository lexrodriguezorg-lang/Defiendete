import {activeDraftId, readDraft, updateDraft, clearDraft} from './draft'
import { useState, useEffect, useRef } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth, pilot } from '../context/AuthContext'
import { ArrowUp, ArrowRight, ArrowUpRight, Search, Paperclip, Mail, FolderOpen, SquarePen, LogOut, Menu, X, BookOpen, ShieldCheck, Check, ChevronDown, MessageSquare } from 'lucide-react'
import Logo from '../components/ui/Logo'
import { stream } from './linaStream'
import './Caso.css'

function caseUrl(id,tab='estrategia') {
  return '/dashboard/usuario?caso='+encodeURIComponent(id)+'&vista='+tab
}

export default function Caso() {
  const { user, logout, first, clearFirst, claim } = useAuth()
  const restricted=pilot||user.guest
  const [gate,setGate]=useState(null)
  const [signing,setSigning]=useState(false)
  const [accessError,setAccessError]=useState('')
  const accessDialog=useRef(null)
  useEffect(()=>{if(gate)accessDialog.current?.showModal();else accessDialog.current?.close()},[gate])
  async function enter(e){
    e.preventDefault()
    const values=Object.fromEntries(new FormData(e.currentTarget))
    setSigning(true);setAccessError('')
    const result=await claim({...values,mode:gate.mode,thread:gate.thread})
    if(result.ok){
      setGate(null)
      navigate(result.thread?caseUrl(result.thread):'/dashboard/usuario?vista=chats',{replace:true})
      setSigning(false)
    }
    else {setAccessError(result.error);setSigning(false)}
  }
  const location = useLocation()
  const navigate = useNavigate()
  const owner=user.email||user.id
  const draftId=first||location.state?.draftId||activeDraftId(owner)
  const requested = new URLSearchParams(location.search).get('actuacion')
  const [workspace, setWorkspace] = useState(null)
  const [thread,setThread] = useState('')
  const [turns,setTurns] = useState([])
  const [draft,setDraft] = useState(readDraft(draftId,owner) || '')
  const [doc,setDoc] = useState(null)
  const [pending,setPending] = useState(null)
  const [error,setError] = useState('')
  const [busy,setBusy] = useState(true)
  const [ready,setReady] = useState(false)
  const [mail,setMail]=useState(null)
  const [fresh,setFresh]=useState(()=>crypto.randomUUID())
  const caseId=thread||fresh
  const useMail=!!mail?.account && !!mail.threads?.includes(caseId)
  const [needsMail,setNeedsMail]=useState(false)
  const [mailBusy,setMailBusy]=useState(false)
  const [mailError,setMailError]=useState(!restricted && new URLSearchParams(location.search).get('gmail')==='error'?'Google no completó la autorización. Comprueba que el permiso sea solo de lectura.':'')
  const fileInputRef = useRef(null)
  const scroll = useRef(null)
  const active = useRef(null)
  const inFlight = useRef(false)
  const [drawer,setDrawer]=useState(false)
  const entry = !turns.length && !pending
  const [settings,setSettings]=useState(false)
  const [query,setQuery]=useState('')
  const composer=useRef(null)
  const currentThread=workspace?.processes.find(p=>p.id===thread)
  const primary=currentThread?.kind==='chat'?null:(currentThread?.case_id||currentThread?.id)
  const caseCard=primary&&workspace?.processes.find(p=>p.id===primary)
  const chats=workspace?.processes.filter(p=>p.has_chat||p.kind==='chat'||p.id===thread&&turns.length).reverse()||[]
  const norm=value=>value?.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')||''
  const visibleChats=chats.filter(chat=>{
    const parent=workspace.processes.find(p=>p.id===chat.case_id)
    return norm([chat.title,chat.reference,parent?.title,parent?.reference].join(' ')).includes(norm(query.trim()))
  })
  useEffect(()=>{
    const area=composer.current
    if(area){area.style.height='auto';area.style.height=area.scrollHeight+'px'}
  },[draft,entry])
  useEffect(()=>{
    if(!busy && !mailBusy && ready && !gate && !settings && !drawer && window.matchMedia('(pointer:fine)').matches)composer.current?.focus({preventScroll:true})
  },[busy,ready,thread])
  const dialog=useRef(null)
  const follow=useRef(true)
  useEffect(()=>{
    if(settings)dialog.current?.showModal()
    else dialog.current?.close()
  },[settings])
  useEffect(()=>{if(mailError)setSettings(true)},[mailError])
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
    const newId=new URLSearchParams(location.search).get("nuevo")||""
    setFresh(/^[0-9a-f-]{36}$/.test(newId)?newId:crypto.randomUUID())
    setNeedsMail(false);follow.current=true;setDrawer(false);setMail(null);setQuery('');setThread('');setWorkspace(null)
    if(restricted)setMail({})
    else api('gmail/status',{signal:ctrl.signal}).then(r=>r.json()).then(data=>{
      if(!ctrl.signal.aborted)setMail(data)
    }).catch(()=>{if(!ctrl.signal.aborted)setMailError('Gmail no está disponible.')})
    setReady(false); setBusy(true); setTurns([]); setError(''); setDoc(null); setPending(null)
    setDraft(readDraft(draftId,owner) || '')
    if(first)clearFirst()
    ;(async()=>{
      try {
        const w = await (await api('workspace',{signal:ctrl.signal})).json()
        const id=user.guest?(w.processes[0]?.id||''):(requested||'')
        const history=id?await read(id,ctrl.signal):{turns:[]}
        if(ctrl.signal.aborted)return
        setWorkspace(w);setThread(id);setTurns(history.turns);setReady(true)
      } catch(e){ if(!ctrl.signal.aborted)setError(e.message) }
      finally {if(!ctrl.signal.aborted)setBusy(false)}
    })()
    return ()=>ctrl.abort()
  },[location.key,user.token])
  useEffect(()=>{if(draftId&&ready)updateDraft(draftId,draft,owner)},[draft,draftId,owner,ready])
  useEffect(()=>{ const box=scroll.current; if(box && follow.current) box.scrollTop=box.scrollHeight },[turns,pending])
  useEffect(()=>{
    if(restricted || !mail || busy || mailBusy)return
    const ctrl=new AbortController()
    async function refresh(){
      if(document.hidden)return
      try{
        const state=await (await api('gmail/status',{signal:ctrl.signal})).json()
        if(ctrl.signal.aborted)return
        if(state.account!==mail.account){
          setMail(state)
          if(mail.account)setError('La conexión de Gmail cambió. Comprueba la cuenta antes de enviar.')
        }else if(state.configured!==mail.configured||JSON.stringify(state.threads)!==JSON.stringify(mail.threads))setMail(state)
      }catch{if(!ctrl.signal.aborted){setMail({configured:mail.configured,account:null})}}
    }
    const timer=setInterval(refresh,30000)
    window.addEventListener('focus',refresh)
    return ()=>{ctrl.abort();clearInterval(timer);window.removeEventListener('focus',refresh)}
  },[mail,busy,mailBusy,user.token])
  function choose(id){
    if(!busy && !mailBusy && (!(draft||doc)||window.confirm('¿Descartar el borrador sin enviar?'))){
      if(draft||doc)clearDraft(draftId,owner)
      navigate('/caso?actuacion='+encodeURIComponent(id))
    }
  }
  async function mailAction(action,file) {
    if(busy||mailBusy)return
    if(action==='connect' && (draft||doc) && !window.confirm('Al abrir Google se perderá el borrador sin enviar. ¿Continuar?'))return
    setMailBusy(true);setMailError('')
    try {
      const body=new FormData()
      if(file)body.append('file',file)
      const target=action==='connect'?action+'?'+new URLSearchParams({thread:caseId,new_case:String(!thread)}):action
      const result=await (await api('gmail/'+target,{method:action==='session'?'DELETE':'POST',...(file?{body}:{})})).json()
      if(action==='connect') {
        const url=new URL(result.url)
        if(url.origin!=='https://accounts.google.com')throw Error('Dirección de Google inesperada.')
        window.location.assign(url.href)
      }else setMail(await (await api('gmail/status')).json())
    }catch(e){setMailError(e.message)}
    finally{setMailBusy(false)}
  }
  async function toggleAccess(resume=false){
    if(busy||mailBusy)return
    if(!mail?.account){setSettings(true);return}
    setMailBusy(true);setError('')
    try{
      const state=await (await api('gmail/access',json('PUT',{thread:caseId,account:mail.account,enabled:resume||!useMail}))).json()
      setMail(state)
      setNeedsMail(false)
      if(resume && state.account===mail.account && state.threads?.includes(caseId))await send(true)
    }catch(e){setError(e.message)}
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
  async function evaluate(turn,change){
    if(busy||mailBusy)return
    setBusy(true)
    try{
      const evaluation=await (await api('chat/valoracion',json('PUT',{thread,request:turn.request,...change}))).json()
      setTurns(prev=>prev.map(t=>t.request===turn.request?{...t,evaluation}:t))
    }catch(e){setError(e.message)}
    finally{setBusy(false)}
  }
  async function send(permit=false,route=false){
    if(route && (!turns.length||draft||doc))return
    const text=route?'Con lo que ya te conté, ¿qué puedo hacer ahora y qué falta confirmar?':draft.trim()
    const authorized=useMail||permit
    if(authorized&&!mail?.account){setSettings(true);return}
    if(!text || busy || mailBusy || (!mail&&!mailError) || !ready || inFlight.current)return
    const signal=active.current.signal
    follow.current=true;inFlight.current=true;setNeedsMail(false)
    let id=thread, created=false
    const request=crypto.randomUUID()
    setError('');setBusy(true);setPending({text,answer:'',source:'Preparando el turno…'})
    try {
      if(!id){
        const item={id:caseId,kind:'chat',title:text.slice(0,64),verification:'Por verificar'}
        const updated=await (await api('workspace',{...json('PUT',{...workspace,processes:[...workspace.processes,item]}),signal})).json()
        id=item.id;created=true;setThread(id);setWorkspace(updated)
      }
      let current={text,document:doc?.text||'',answer:'',request}
      const res=await api('chat/lina',{...json('POST',{thread:id,text,route,document:current.document,request,gmail:authorized,gmail_account:authorized?mail.account:null,revision:turns.length}),signal})
      await stream(res,e=>{
        current={...current,...e,answer:(e.reset?'':current.answer)+(e.delta||'')}
        if(!signal.aborted)setPending(current)
      })
      if(!signal.aborted){
        if(current.needs_gmail){
          setDraft(text);setNeedsMail(true)
          return
        }
        clearDraft(draftId,owner);setDraft('');setTurns([...turns,current]);setDoc(null)
        if(current.locked){
          setAccessError('')
          setGate({mode:'register',thread:id})
        }else if(current.organized){
          navigate(caseUrl(id),{replace:true})
        }else if(created)navigate('/caso?actuacion='+encodeURIComponent(id),{replace:true})
      }
    }catch(e){
      if(signal.aborted)return
      setDraft(text);setError(e.message)
      if(authorized)try{
        const state=await (await api('gmail/status',{signal})).json()
        if(!signal.aborted)setMail(state)
      }catch{}
      if(id)try{
        const saved=await read(id,signal)
        setTurns(saved.turns)
        if(saved.turns.some(x=>x.request===request)){clearDraft(draftId,owner);setDraft('');setDoc(null);setError('El turno ya quedó guardado.')}
      }catch{setReady(false)}
    }finally{
      inFlight.current=false
      if(!signal.aborted){setBusy(false);setPending(null)}
    }
  }
  const inputProps={value:draft,onChange:e=>{setNeedsMail(false);setDraft(e.target.value)},maxLength:4500,disabled:busy||mailBusy||!ready,
    onKeyDown:e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();send()}}}
  const locked=busy||!ready||mailBusy||(!mail&&!mailError)
  const gmail=mail?.account
  const mailLabel=useMail?'Gmail automático':gmail?'Activar Gmail':mail?.configured?'Reconectar Gmail':'Conectar Gmail'
  return <div className={`ln ${user.guest?"ln-visitor":""} ${entry?"ln-start":""}`} onKeyDown={e=>{if(e.key==='Escape')setDrawer(false)}}>
    {user.guest && <dialog className="access14" aria-labelledby="ln-access-title" ref={accessDialog} onCancel={e=>{if(signing)e.preventDefault();else setGate(null)}}>
      <button type="button" className="ln-close" disabled={signing} onClick={()=>setGate(null)} aria-label="Cerrar"><X/></button>
      <h2 id="ln-access-title">{gate?.mode==='register'?'Guarda tu consulta':'Entra a tu cuenta'}</h2>
      <p>{gate?.thread?'Guarda la conversación en tu cuenta para consultar la orientación inicial gratuita. Cualquier servicio adicional se cotiza aparte.':'Retoma la conversación que guardaste en tu cuenta.'}</p>
      {pilot&&<small>Cuenta temporal hasta apagar el piloto. Usa datos ficticios y una contraseña exclusiva.</small>}
      <form onSubmit={enter}>
        {gate?.mode==='register'&&<label>Nombre o alias<input name="nombre" autoComplete="nickname" maxLength={100} required/></label>}
        <label>Correo {pilot?'de prueba':''}<input type="email" name="email" placeholder={pilot?'alias@example.org':''} required autoComplete="email"/></label>
        <label>Contraseña<input type="password" name="password" placeholder={gate?.mode==='register'?'Mínimo 10 caracteres':''} required minLength={gate?.mode==='register'?10:undefined} autoComplete={gate?.mode==='login'?'current-password':'new-password'}/></label>
        {accessError&&<span role="alert">{accessError}</span>}
        <button disabled={signing} className="ln-review">{signing?'Abriendo…':gate?.mode==='register'?'Crear cuenta y abrir mi panel':gate?.thread?'Abrir mi panel':'Retomar mis consultas'}</button>
      </form>
      {gate?.thread&&<button disabled={signing} onClick={()=>{setAccessError('');setGate({...gate,mode:gate.mode==='login'?'register':'login'})}}>{gate.mode==='login'?'Crear una cuenta':'Ya tengo cuenta'}</button>}
    </dialog>}
    {!user.guest && <>{drawer && <button aria-label="Cerrar historial" className="ln-shade" onClick={()=>setDrawer(false)}/>}
    <aside className={drawer?'ln-open':''}>
      <div className="ln-brand">{pilot?<Logo size={33}/>:<Link to="/"><Logo size={33}/></Link>}
        <button className="ln-mobile" aria-label="Cerrar menú" onClick={()=>setDrawer(false)}><X/></button></div>
      <button className="ln-new" disabled={locked} onClick={()=>choose('')}><SquarePen/>Nueva consulta</button>
      <Link to="/dashboard/usuario?vista=casos"><FolderOpen/>Mis casos</Link>
      <div className="ln-history">
        <Link to="/dashboard/usuario?vista=chats">Conversaciones <ArrowUpRight/></Link>
        {chats.length>1&&<label><Search/><input aria-label="Buscar conversaciones" type="search" placeholder="Título o radicado" value={query} onChange={e=>setQuery(e.target.value)}/></label>}
      </div>
      <nav aria-label="Conversaciones">
        {visibleChats.map(p=><button key={p.id} disabled={locked}
          aria-current={thread===p.id?'page':undefined} title={p.title} onClick={()=>choose(p.id)}>
          <MessageSquare/><span>{p.title}</span></button>)}
        {ready&&!visibleChats.length&&<p>{query?'Sin coincidencias.':'Tus consultas aparecerán aquí.'}</p>}
      </nav>
      <footer>
        {!pilot && <><button disabled={mailBusy} onClick={()=>{setDrawer(false);setSettings(true)}}><GmailMark connected={!!gmail}/>Gmail
          <small>{gmail?'Conectado':'Conectar'}</small></button>
        <button disabled={busy||mailBusy} onClick={()=>{logout();navigate('/registro',{replace:true})}}><LogOut/>Cambiar de persona</button></>}
        <button disabled={busy||mailBusy} onClick={logout}>Cerrar sesión</button>
      </footer>
    </aside></>}
    <main>
      <header>
        {user.guest?<Link aria-label="Defiéndete, inicio" to="/"><Logo size={36}/></Link>:<button className="ln-mobile" onClick={()=>setDrawer(true)} aria-label="Abrir historial"><Menu/></button>}
        {caseCard?<Link className="ln-open-case" to={caseUrl(primary,'inicio')} title={caseCard.title}><FolderOpen/><span>{caseCard.title}</span><ArrowUpRight/></Link>:
          <b>{currentThread&&!user.guest?currentThread.title:'Consulta inicial'}</b>}
        {user.guest?(!turns.length||turns.at(-1)?.locked)&&<button className="ln-access" onClick={()=>{setAccessError('');setGate({mode:'login',thread:turns.at(-1)?.locked?thread:''})}} disabled={busy||!!(turns.length&&!turns.at(-1)?.locked)}>Ingresar <ArrowUpRight/></button>:pilot?<span style={{marginLeft:"auto"}}>Piloto</span>:<button className="ln-info" onClick={()=>setSettings(true)} aria-label="Privacidad, Gmail y consultas oficiales">
          <ShieldCheck/><span>Consulta privada</span><ChevronDown/></button>}
        {!user.guest&&<button className="ln-mobile" disabled={locked} onClick={()=>choose('')} aria-label="Nueva consulta"><SquarePen/></button>}
      </header>
      <div className="ln-scroll" ref={scroll} onScroll={e=>{const el=e.currentTarget;follow.current=el.scrollHeight-el.scrollTop-el.clientHeight<90}}>
        <div className="ln-column">
          {entry && <div className="ln-welcome">
            <div className="ln-kicker">{caseCard?'Consulta sobre tu caso':'Primera orientación gratuita'}</div>
            <h1>{!ready&&busy?'Abriendo tu consulta…':caseCard?'¿Qué cambió en tu caso?':<>¿Qué necesitas <em>resolver?</em></>}</h1>
            <p>{caseCard?'Cuéntanos qué pasó desde la última vez. Incluye cualquier novedad que pueda cambiar el siguiente paso.':'Cuéntanos qué pasó y qué quieres conseguir. Si tienes una fecha límite, inclúyela en tu mensaje.'}</p>
          </div>}
          {[...turns,...(pending?[pending]:[])].map((t,i)=><article key={i}>
            <div className="ln-own">{t.text}
              {t.document && <details><summary>Documento aportado</summary>{t.document}</details>}</div>
            <div className="ln-answer">
              <div>
                {t.excluded && <p className="ln-alert">Descartamos esta respuesta por datos o formato sin respaldo. Conservamos tu mensaje.</p>}
                {t.mail_status && <small style={{display:"block"}}>{t.mail_status}</small>}
                {t.withheld?<p className="ln-muted" role="status">Tu relato quedó guardado. La respuesta no pasó la revisión. Puedes seguir contando lo ocurrido o organizar el caso.</p>:t.excluded?<details><summary>Ver respuesta descartada</summary><Reply text={t.answer}/></details>:t.locked?<section className="ln-route">
                  <strong>Tu orientación inicial está lista</strong>
                  <p>Guarda la consulta para ver la estrategia preliminar y revisar el alcance y el costo del apoyo disponible. Sin compromiso de pago.</p>
                  {i===turns.length-1&&!pending&&<button className="ln-review" disabled={locked} onClick={()=>{setAccessError('');setGate({mode:'register',thread})}}>Ver estrategia y costo</button>}
                </section>:t.unverified_mail?<details className="ln-alert"><summary>Lectura sin verificar · Ver respuesta anterior</summary>
                  <p>Solo se conservaron encabezados. Esta interpretación quedó fuera del contexto.</p>
                  <Reply text={t.answer}/></details>:t.evidence_only?null:t.answer?<Reply text={t.answer}/>:<p className="ln-muted ln-working" role="status">{t.progress||'Preparando la respuesta…'}</p>}
                {t.route && !t.locked && !t.excluded && <section className="ln-route">
                  {primary&&<Link to={caseUrl(primary)} className="ln-strategy">Ver estrategia del caso <ArrowUpRight/></Link>}
                  <strong>¿Te quedó claro el siguiente paso?</strong>
                  <div>{[true,false].map(v=><button key={String(v)} disabled={locked} aria-pressed={t.evaluation?.useful===v} onClick={()=>evaluate(t,{useful:v})}>{v?'Sí':'Todavía no'}</button>)}</div>
                  {t.evaluation?.useful===false && <small>Puedes seguir conversando aquí y aclarar lo que te falta.</small>}
                  {t.service && <div className="ln-service">
                    <small>Apoyo opcional de Defiéndete</small>
                    <strong>{t.service.name}</strong><p>{t.service.deliverable}</p>
                    <button disabled={locked} aria-pressed={!!t.evaluation?.interested} onClick={()=>evaluate(t,{interested:!t.evaluation?.interested})}>{t.evaluation?.interested?'Interés guardado · Quitar':'Me interesa conocer el costo'}</button>
                    <small>Esta elección queda en la consulta. No genera solicitudes ni cobros.</small>
                  </div>}
                </section>}
                {t.hits?.length ? <details className="ln-sources" open={t.evidence_only||undefined}><summary><BookOpen/>{[...new Set(t.hits.map(x=>x.tipo==='declaración'?'Historial de la consulta':x.tipo))].join(' · ')} ({t.hits.length})<ChevronDown/></summary>
                  <small>{t.source}</small>
                  {t.hits.map((x,k)=><section key={k}><strong>[{k+1}] {x.tipo} · {x.source}</strong>
                    <p>{x.text}</p>{x.partial && <small>Extracto parcial · </small>}
                    {x.gmail_id && /^[A-Za-z0-9_-]+$/.test(x.gmail_id) && <a target="_blank" rel="noreferrer"
                      href={'https://mail.google.com/mail/u/'+(gmail?'?authuser='+encodeURIComponent(gmail):'0/')+'#all/'+x.gmail_id}>Abrir en Gmail</a>}</section>)}
                </details>:!t.mail_status && t.source && <small>{t.source}</small>}
              </div>
            </div>
          </article>)}
        </div>
      </div>
      <div className="ln-column ln-bottom">
        {error && <div role="alert" className="ln-alert">{error}
          <button onClick={()=>ready?setError(''):window.location.reload()}>{ready?'Cerrar':'Recargar'}</button></div>}
        {needsMail && <div className="ln-permission" role="status">
          <span>Esta consulta requiere revisar Gmail. Puedes permitir la lectura para esta consulta hasta que la pauses o termine la sesión.</span>
          <button className="ln-review" disabled={locked} onClick={()=>{
            if(!gmail){setSettings(true);return}
            toggleAccess(true)
          }}>{gmail?'Activar para esta consulta y continuar':'Conectar Gmail'}</button>
          <button onClick={()=>{setNeedsMail(false)}}>Ahora no</button>
        </div>}
        {turns.length>0 && !pending && !draft && !doc && (turns.at(-1).excluded||!turns.at(-1).route||(!user.guest&&!turns.at(-1).organized)) && <button className="ln-next" disabled={locked} onClick={()=>send(false,true)}>{turns.at(-1).withheld?"Organizar con lo que ya conté":turns.at(-1).excluded?"Reconstruir desde mi relato":turns.at(-1).route?"Organizar expediente":"Ver mis próximos pasos"} <ArrowRight/></button>}
        <div className="ln-compose">
          {doc && <details><summary>Documento adjunto {doc.partial?'· parcial':''}</summary>
            <p>{doc.text}</p><button disabled={busy} onClick={()=>setDoc(null)}>Quitar archivo</button></details>}
          <textarea ref={composer} rows={1} placeholder={entry?"Escribe aquí con tus palabras…":"Escribe un mensaje…"} aria-label="Mensaje" {...inputProps}/>
          <div className="ln-tools">
            {!restricted && <><button disabled={locked} onClick={()=>fileInputRef.current?.click()} aria-label="Adjuntar PDF o TXT" title="Adjuntar PDF o TXT"><Paperclip/><span>Adjuntar</span></button>
            <input ref={fileInputRef} type="file" accept=".txt,.pdf" hidden onChange={attach}/>
            <button className="ln-gmail" data-connected={!!gmail} disabled={locked||!mail} aria-pressed={useMail}
              onClick={()=>toggleAccess()}
              title={gmail?(useMail?'Pausar Gmail en esta consulta':'Permitir lectura automática en esta consulta'):'Configurar Gmail'}>
              <GmailMark connected={!!gmail}/>{mailLabel}{useMail && <Check/>}</button></>}
            {draft.length>3900&&<small className="ln-count">{4500-draft.length} caracteres disponibles</small>}
            <button className="ln-send" aria-label="Enviar mensaje" disabled={locked||!draft.trim()} onClick={()=>send()}><ArrowUp/></button>
          </div>
        </div>
        <small role="status">{pilot?"Solo casos ficticios · Sin datos personales · Verifica la orientación":useMail?'La asistente puede consultar Gmail cuando lo necesite. Pulsa para pausar.':gmail?'Gmail conectado · Lectura en pausa para esta consulta.':'Asistencia con IA · Verifica la información antes de tomar decisiones.'}</small>
      </div>
    </main>
    {!restricted && <dialog ref={dialog} onCancel={()=>setSettings(false)} aria-labelledby="ln-settings">
      <button className="ln-close" aria-label="Cerrar" onClick={()=>setSettings(false)}><X/></button>
      <h2 id="ln-settings">Gmail y privacidad</h2>
      {mailError && <p role="alert" className="ln-alert">{mailError}</p>}
      <p>{gmail||'Vincula una cuenta para consultar mensajes y adjuntos.'}</p>
      <p>Al conectar, la asistente podrá buscar y leer mensajes y adjuntos del buzón cuando lo necesite en esta consulta. Puedes pausar la lectura en cualquier momento. El permiso termina al desconectar, reiniciar el servidor o vencer la sesión. Los extractos se guardan cifrados con la conversación y se conservan al desconectar.</p>
      {gmail?<button disabled={busy||mailBusy} onClick={()=>mailAction('session')}>Desconectar Gmail</button>:<>
        {mail?.configured && <button disabled={locked} onClick={()=>mailAction('connect')}>Conectar para esta consulta</button>}
        <label>{mail?.configured?'Cambiar cliente OAuth':'Seleccionar JSON de escritorio de Google'}
          <input type="file" accept=".json" disabled={locked} onChange={e=>{const f=e.target.files[0];e.target.value='';if(f)mailAction('client',f)}}/>
        </label></>}
      <h3>Consultas oficiales</h3>
      <p>La asistente no accede directamente a expedientes judiciales.</p>
      <a href="https://consultaprocesos.ramajudicial.gov.co/" target="_blank" rel="noreferrer">Rama Judicial</a> · <a href="https://consulta-web.fiscalia.gov.co/" target="_blank" rel="noreferrer">Fiscalía</a>
    </dialog>}
  </div>
}

function GmailMark({connected}){
  if(!connected)return <Mail/>
  return <svg className="ln-mark" aria-hidden="true" viewBox="0 0 24 18" fill="none" strokeWidth="4.5" strokeLinejoin="round">
    <path stroke="#4285f4" d="M2.5 17V4"/><path stroke="#159447" d="M21.5 17V4"/>
    <path stroke="#db3830" d="M2.5 3L12 10L21.5 3"/><path stroke="#f6b704" d="M19 5L22 3"/>
  </svg>
}

export function Reply({text}){
  return text.split(/\n+/).map((line,i)=>{
    if(line.startsWith('«'))return <blockquote key={i}>{line}</blockquote>
    const content=line.trim().replace(/^#{1,6}\s+/,'').replace(/^[-*]\s+/,'• ')
    return content?<p key={i}>{content.split(/(\*\*[^*]+\*\*)/g).map((s,j)=>j%2?<strong key={j}>{s.slice(2,-2)}</strong>:s)}</p>:null
  })
}
