import {bridgeFetch as fetch} from '../bridge'
import {readDraft,clearDraft} from '../pages/draft'
import { useState, useEffect, useRef } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { ClipboardList, CalendarClock, FileSearch, ArrowUp, ArrowRight, ArrowUpRight, Search, FolderOpen, SquarePen, LogOut, Menu, X, BookOpen, ChevronDown, MessageSquare } from 'lucide-react'
import Logo from '../components/ui/Logo'
import { stream } from './stream'
import { closureRequest, hasStory, nextPrompt, socialTurn, newerInput } from './conversacion'
import './Caso.css'

const guides=[
  [FileSearch,'Entender un documento','¿Quién lo envió y qué parte te preocupa? Puedes copiar aquí el fragmento que quieres entender.'],
  [CalendarClock,'Revisar una fecha','Indica qué día recibiste el aviso, cómo llegó y la fecha exacta que aparece en el texto.'],
  [ClipboardList,'Ordenar los hechos','Empieza por el primer hecho que recuerdes. Añade qué ocurrió después y qué quieres resolver hoy.']
]

const reasons={
  identidad:'No se pudo comprobar a quién se atribuyó un dato o una función.',
  hechos:'La revisión detectó una posible diferencia con tu relato.',
  trato:'El tono de la respuesta no fue adecuado.',
  gestion:'Se mencionó una gestión o un acceso sin verificar.',
  plantilla:'La respuesta quedó incompleta o tenía un formato incorrecto.',
  referencia:'La cita no coincide con las fuentes disponibles.',
  ancla:'Faltó una cita de tu relato que respaldara el cierre.',
  control:'La verificación no devolvió un resultado válido.',
  expediente:'Faltó una tarea válida para incorporar al expediente.'
}

function Revision({checks}){
  if(!checks?.length)return null
  const why=[...new Set(checks.map(c=>reasons[c.reason]||'No se pudo confirmar el respaldo de la respuesta.'))]
  return <details className="ln-muted"><summary>¿Qué pasó?</summary>
    {why.map(v=><p key={v}>{v}</p>)}
  </details>
}

function caseUrl(id,tab='estrategia') {
  return '/dashboard/usuario?caso='+encodeURIComponent(id)+'&vista='+tab
}

export default function Caso() {
  const {user,logout}=useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const requested = new URLSearchParams(location.search).get('actuacion')
  const [workspace, setWorkspace] = useState(null)
  const [thread,setThread] = useState('')
  const [turns,setTurns] = useState([])
  const next=nextPrompt(turns)
  const firstStory=turns.findIndex(hasStory)
  const [draft,setDraft] = useState(readDraft(location.state?.draftId) || '')
  const [pending,setPending] = useState(null)
  const [error,setError] = useState('')
  const [busy,setBusy] = useState(true)
  const [ready,setReady] = useState(false)
  const [fresh,setFresh]=useState(()=>crypto.randomUUID())
  const caseId=thread||fresh
  const scroll = useRef(null)
  const active = useRef(null)
  const inFlight = useRef(false)
  const [drawer,setDrawer]=useState(false)
  const entry = !turns.length && !pending
  const [query,setQuery]=useState('')
  const [guide,setGuide]=useState(null)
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
    if(!busy && ready && !drawer && window.matchMedia('(pointer:fine)').matches)composer.current?.focus({preventScroll:true})
  },[busy,ready,thread])
  const follow=useRef(true)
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
    setFresh(crypto.randomUUID())
    follow.current=true;setDrawer(false);setQuery('');setGuide(null);setThread('');setWorkspace(null)
    setReady(false); setBusy(true); setTurns([]); setError(''); setPending(null)
    setDraft(readDraft(location.state?.draftId) || '')
    ;(async()=>{
      try {
        const w = await (await api('workspace',{signal:ctrl.signal})).json()
        const id=requested||''
        const history=id?await read(id,ctrl.signal):{turns:[]}
        if(ctrl.signal.aborted)return
        setWorkspace(w);setThread(id);setTurns(history.turns);setReady(true)
      } catch(e){ if(!ctrl.signal.aborted)setError(e.message) }
      finally {if(!ctrl.signal.aborted)setBusy(false)}
    })()
    return ()=>ctrl.abort()
  },[location.key,user.token])
  useEffect(()=>{ const box=scroll.current; if(box && follow.current) box.scrollTop=box.scrollHeight },[turns,pending])
  function choose(id){
    if(!busy && (!draft||window.confirm('¿Descartar el borrador sin enviar?')))
      navigate('/caso?actuacion='+encodeURIComponent(id))
  }
  async function evaluate(turn,change){
    if(busy)return
    setBusy(true)
    try{
      const evaluation=await (await api('chat/valoracion',json('PUT',{thread,request:turn.request,...change}))).json()
      setTurns(prev=>prev.map(t=>t.request===turn.request?{...t,evaluation}:t))
    }catch(e){setError(e.message)}
    finally{setBusy(false)}
  }
  async function send(route=false){
    if(route && (!next||draft))return
    const text=route?closureRequest:draft.trim()
    if(!text || busy || !ready || inFlight.current || active.current.signal.aborted)return
    const signal=active.current.signal
    follow.current=true;inFlight.current=true
    let id=thread
    const request=crypto.randomUUID()
    setError('');setBusy(true);setPending({text,answer:'',progress:'Preparando la consulta…'})
    setDraft('')
    try {
      if(!id){
        const item={id:caseId,kind:'chat',title:text.slice(0,64),verification:'Por verificar'}
        const updated=await (await api('workspace',{...json('PUT',{...workspace,processes:[...workspace.processes,item]}),signal})).json()
        id=item.id;setThread(id);setWorkspace(updated)
      }
      let current={text,answer:'',request,route_requested:route}
      const res=await api('chat/lina',{...json('POST',{thread:id,text,route,request,revision:turns.length}),signal})
      await stream(res,e=>{
        current={...current,...e,answer:(e.reset?'':current.answer)+(e.delta||'')}
        if(!signal.aborted)setPending(current)
      })
      if(!signal.aborted){
        if(current.locked||current.needs_gmail)throw Error('En esta sesión solo puedes enviar texto.')
        setTurns([...turns,current])
        if(current.organized){
          navigate(caseUrl(id),{replace:true})
        }else if(!requested)navigate('/caso?actuacion='+encodeURIComponent(id),{replace:true})
      }
    }catch(e){
      if(signal.aborted)return
      setDraft(route?'':text);setError(e.message)
      if(id)try{
        const saved=await read(id,signal)
        if(signal.aborted)return
        setTurns(saved.turns)
        const completed=saved.turns.find(x=>x.request===request)
        if(completed){
          setDraft('');setError('')
          if(completed.organized)navigate(caseUrl(id),{replace:true})
          else if(!requested)navigate('/caso?actuacion='+encodeURIComponent(id),{replace:true})
        }
      }catch{if(!signal.aborted)setReady(false)}
    }finally{
      inFlight.current=false
      if(!signal.aborted){setBusy(false);setPending(null)}
    }
  }
  // Consume el identificador de la portada una sola vez y solo al abrir un chat vacío.
  useEffect(()=>{
    const id=location.state?.draftId
    if(!id||!ready||busy||!draft.trim()||thread||requested||inFlight.current||readDraft(id)!==draft)return
    clearDraft()
    send()
  },[ready,busy,draft,thread,requested,location.key])
  const locked=busy||!ready
  const inputProps={value:draft,onChange:e=>setDraft(e.target.value),maxLength:4500,disabled:locked,
    onKeyDown:e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing&&window.matchMedia('(pointer:fine)').matches){e.preventDefault();send()}}}
  return <div className={`ln ${entry?"ln-start":""}`} onKeyDown={e=>{if(e.key==='Escape')setDrawer(false)}}>
    {drawer && <button aria-label="Cerrar historial" className="ln-shade" onClick={()=>setDrawer(false)}/>}
    <aside className={drawer?'ln-open':''}>
      <div className="ln-brand"><Link aria-label="Defiéndete, inicio" to="/"><Logo size={33}/></Link>
        <button className="ln-mobile" aria-label="Cerrar menú" onClick={()=>setDrawer(false)}><X/></button></div>
      <button className="ln-new" disabled={locked} onClick={()=>choose('')}><SquarePen/>Nueva consulta</button>
      <Link to="/dashboard/usuario"><FolderOpen/>Mi expediente</Link>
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
        <button disabled={busy} onClick={logout}><LogOut/>Cerrar sesión</button>
      </footer>
    </aside>
    <main>
      <header>
        <button className="ln-mobile" onClick={()=>setDrawer(true)} aria-label="Abrir historial"><Menu/></button>
        {caseCard?<Link className="ln-open-case" to={caseUrl(primary,'inicio')} title={caseCard.title}><FolderOpen/><span>{caseCard.title}</span><ArrowUpRight/></Link>:
          <b>{currentThread?currentThread.title:'Consulta inicial'}</b>}
        <span className="ln-session">{ready&&!error?'IA conectada':''}</span>
        <button className="ln-mobile" disabled={locked} onClick={()=>choose('')} aria-label="Nueva consulta"><SquarePen/></button>
      </header>
      <div className="ln-scroll" ref={scroll} onScroll={e=>{const el=e.currentTarget;follow.current=el.scrollHeight-el.scrollTop-el.clientHeight<90}}>
        <div className="ln-column">
          {entry && <div className="ln-welcome">
            <div className="ln-kicker">{caseCard?'Consulta sobre tu caso':'Primera orientación gratuita'}</div>
            <h1>{!ready&&busy?'Abriendo tu consulta…':caseCard?'¿Qué cambió en tu caso?':'¿Qué necesitas resolver?'}</h1>
            <p>{caseCard?'Incluye cualquier novedad que pueda cambiar tus próximos pasos.':'Cuéntanos qué pasó y qué quieres conseguir.'}</p>
          </div>}
          {[...turns,...(pending?[pending]:[])].map((t,i)=>{
            const social=socialTurn(t)||((t.route_requested||t.text===closureRequest)&&(firstStory<0||i<firstStory))
            const previous=t.route&&newerInput(turns,i)
            return <article key={i}>
            <div className="ln-own">{t.text}</div>
            <div className="ln-answer">
              <div>
                {social&&(t.excluded||t.withheld)
                  ?<p className="ln-muted" role="status">No pude responder a tu mensaje. Puedes volver a intentarlo.</p>
                  :t.excluded?<p className="ln-alert">Descartamos esta respuesta por datos o formato sin respaldo. Conservamos tu mensaje.</p>
                  :t.withheld?<p className="ln-muted" role="status">{t.route_requested||t.text===closureRequest?'No se pudo verificar la orientación. Tu expediente sigue sin cambios.':'No pude verificar la respuesta. Conservé tu mensaje para que puedas seguir sin repetirlo.'}</p>
                  :previous?<details><summary>Orientación anterior a tus últimos mensajes</summary><Reply text={t.answer}/></details>
                  :t.answer?<Reply text={t.answer}/>
                  :<p className="ln-muted ln-working" role="status">{t.progress||'Preparando la respuesta…'}</p>}
                {t.withheld&&<Revision checks={t.checks}/>}
                {t.route && !previous && !t.excluded && !t.withheld && !social && <section className="ln-route">
                  {primary&&<Link to={caseUrl(thread)} className="ln-strategy">Ver orientación del caso <ArrowUpRight/></Link>}
                  <strong>¿Te quedó claro el siguiente paso?</strong>
                  <div>{[true,false].map(v=><button key={String(v)} disabled={locked} aria-pressed={t.evaluation?.useful===v} onClick={()=>evaluate(t,{useful:v})}>{v?'Sí':'Todavía no'}</button>)}</div>
                  {t.evaluation?.useful===false && <small>Puedes seguir conversando aquí y aclarar lo que te falta.</small>}
                  {t.service && <div className="ln-service">
                    <small>Servicio adicional</small>
                    <strong>{t.service.name}</strong><p>{t.service.deliverable}</p>
                    <button disabled={locked} aria-pressed={!!t.evaluation?.interested} onClick={()=>evaluate(t,{interested:!t.evaluation?.interested})}>{t.evaluation?.interested?'Interés guardado · Quitar':'Me interesa conocer el costo'}</button>
                    <small>Esta elección queda en la consulta. No genera solicitudes ni cobros.</small>
                  </div>}
                </section>}
                {t.hits?.length ? <details className="ln-sources" open={t.evidence_only||undefined}><summary><BookOpen/>{[...new Set(t.hits.map(x=>x.tipo==='declaración'?'Historial de la consulta':x.tipo))].join(' · ')} ({t.hits.length})<ChevronDown/></summary>
                  <small>{t.source}</small>
                  {t.hits.map((x,k)=><section key={k}><strong>[{k+1}] {x.tipo} · {x.source}</strong>
                    <p>{x.text}</p>{x.partial && <small>Extracto parcial · </small>}
                  </section>)}
                </details>:null}
              </div>
            </div>
          </article>})}
        </div>
      </div>
      <div className="ln-column ln-bottom">
        {error && <div role="alert" className="ln-alert">{error}
          <button onClick={()=>ready?setError(''):window.location.reload()}>{ready?'Cerrar':'Recargar'}</button></div>}
        {next && !pending && !draft && <button className="ln-next" disabled={locked} onClick={()=>send(true)}>{next} <ArrowRight/></button>}
        <div className="ln-compose">
          {entry&&guide!==null&&<div className="ln-tip" role="status">
            <span>{guides[guide][2]}</span>
            <button aria-label="Cerrar sugerencia" onClick={()=>{setGuide(null);composer.current?.focus()}}><X/></button>
          </div>}
          <textarea ref={composer} rows={1} placeholder={entry?"Escribe aquí con tus palabras…":"Escribe un mensaje…"} aria-label="Mensaje" {...inputProps}/>
          <div className="ln-tools">
            {draft.length>3900&&<small className="ln-count">{4500-draft.length} caracteres disponibles</small>}
            <button className="ln-send" aria-label="Enviar mensaje" disabled={locked||!draft.trim()} onClick={()=>send()}><ArrowUp/></button>
          </div>
        </div>
        {entry&&!caseCard&&<div className="ln-guides" role="group" aria-label="Ideas para empezar">
          {guides.map(([Icon,label],i)=><button key={label} type="button" disabled={locked} aria-pressed={guide===i}
            onClick={()=>{setGuide(guide===i?null:i); composer.current?.focus()}}>
            <Icon/><span>{label}</span><ArrowUpRight/>
          </button>)}
        </div>}
        <small>Verifica la orientación de la IA. Al cerrar la sesión o el conector, perderás el acceso al chat.</small>
      </div>
    </main>
  </div>
}

export function Reply({text}){
  return text.split(/\n+/).map((line,i)=>{
    if(line.startsWith('«'))return <blockquote key={i}>{line}</blockquote>
    const content=line.trim().replace(/^#{1,6}\s+/,'').replace(/^[-*]\s+/,'• ')
    return content?<p key={i}>{content.split(/(\*\*[^*]+\*\*)/g).map((s,j)=>j%2?<strong key={j}>{s.slice(2,-2)}</strong>:s)}</p>:null
  })
}
