import {oferta} from '../pages/oferta'
import {useState,useEffect,useRef} from 'react'
import {Link} from 'react-router-dom'
import {BookOpen,FolderOpen,CalendarDays,ListChecks,Files,MessagesSquare,Scale,ArrowUpRight,ArrowRight,Plus,LogOut,Clock3,UserRoundCheck,Download,Upload,ChevronRight,ChevronDown,Check,CheckCircle2,Copy,FileText,Pencil,Search,ArrowLeft,Landmark,Paperclip,CalendarPlus,UserRound,Menu,X,ChevronUp,PanelLeft,CalendarClock} from 'lucide-react'
import {bridgeFetch as fetch} from '../bridge'
import {useAuth} from '../context/AuthContext'
import Ficha from './Ficha'
import {Reply} from './Caso'
import {newerInput} from './conversacion'
import Logo from '../components/ui/Logo'
import {closed,getCases,dateOrder,candidates,dayText,unfinished,today} from './expediente20'
import './Seguimiento.css'

const pilot=true
const sections=[
  ['inicio','Plan de trabajo',ListChecks],['resumen','Hechos y fuentes',BookOpen],['cronologia','Cronología',Clock3],
  ['pruebas','Documentos',Files],['estrategia','Orientación',Scale],['revision','Revisión profesional',UserRoundCheck]
]
const chatUrl=id=>'/caso?actuacion='+encodeURIComponent(id||'')
const states={preparar:'Pendiente',listo:'Listo para presentar',radicado:'Radicado',respuesta:'Respuesta recibida',completada:'Completada'}
function TaskForm({task,save,files,busy,close}){
  const [state,setState]=useState(task?.status||'preparar')
  const [deadline,setDeadline]=useState(task?.deadline||'')
  const receipt=['radicado','respuesta'].includes(state)
  return <form className="w20-form w20-task-form" onSubmit={e=>{
    e.preventDefault()
    const f=Object.fromEntries(new FormData(e.currentTarget))
    save({...task,...f,title:f.title.trim(),id:task?.id||crypto.randomUUID()})
  }}>
    <label className="wide">Tarea<textarea name="title" defaultValue={task?.title} required maxLength={300} rows={2} placeholder="¿Qué necesitas hacer?" autoFocus/></label>
    <label>Responsable<select name="actor" defaultValue={task?.actor||'Ciudadano'}>{[...new Set(['Ciudadano','Abogado','Autoridad',task?.actor].filter(Boolean))].map(name=><option key={name}>{name}</option>)}</select></label>
    <label>Estado<select name="status" value={state} onChange={e=>setState(e.target.value)}>{Object.entries(states).filter(([k])=>!pilot||!['radicado','respuesta'].includes(k)).map(([k,label])=><option value={k} key={k}>{label}</option>)}</select></label>
    <label>Fecha límite<input type="date" name="deadline" value={deadline} onChange={e=>setDeadline(e.target.value)}/></label>
    <label>Fuente de la fecha<input name="deadline_source" defaultValue={task?.deadline_source} required={!!deadline} placeholder={deadline?'Indica el soporte':'Opcional sin fecha'}/></label>
    {!pilot&&<details className="wide" open={receipt||!!task?.receipt||undefined}><summary>Constancia y fecha de radicación</summary>
      <div className="w20-form"><label>Archivo<select required={receipt} name="receipt" defaultValue={task?.receipt||''}><option value="">Seleccionar documento</option>{files.map(f=><option key={f.id} value={f.id}>{f.name}</option>)}</select></label>
      <label>Fecha de radicación<input type="date" name="submitted_at" required={receipt} defaultValue={task?.submitted_at}/></label></div>
      {receipt&&!files.length&&<p role="alert">Para registrar la radicación, carga la constancia en Documentos.</p>}</details>}
    <div className="wide w20-row"><button type="button" onClick={close}>Cancelar</button><button className="solid" disabled={busy}>Guardar tarea</button></div>
  </form>
}
// Se descarga únicamente un recordatorio de día completo sin nombres ni radicados.
function calendarReminder(day){
  const stamp=new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d+Z$/,'Z')
  const body=['BEGIN:VCALENDAR','PRODID:-//Defiendete//Plazos//ES','VERSION:2.0','BEGIN:VEVENT',
    'UID:'+crypto.randomUUID()+'@defiendete.local','DTSTAMP:'+stamp,
    'DTSTART;VALUE=DATE:'+day.replace(/-/g,''),'SUMMARY:Revisar plazo en Defiéndete',
    'CLASS:PRIVATE','TRANSP:TRANSPARENT','END:VEVENT','END:VCALENDAR',''].join('\r\n')
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([body],{type:'text/calendar;charset=utf-8'}))
  a.download='Plazo-'+day+'.ics'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}

function Work({p,edit,run,files,busy,go}){
  const [editor,setEditor]=useState(null)
  const [filter,setFilter]=useState('pending')
  const tasks=p.actions||[]
  const open=tasks.filter(a=>!closed(a)).sort(dateOrder)
  const done=tasks.filter(closed)
  useEffect(()=>{if(filter==='dated'&&!open.some(t=>t.deadline))setFilter('pending')},[tasks,filter])
  const save=(item)=>run(async()=>{
    if(!item.title)throw Error('Escribe una tarea.')
    await edit({actions:tasks.some(a=>a.id===item.id)?tasks.map(a=>a.id===item.id?item:a):[...tasks,item]})
    setEditor(null);setFilter(closed(item)?'done':'pending')
  })
  const issues=p.pending.filter(x=>x.trim()&&!tasks.some(t=>t.title===x))
  const dated=open.filter(t=>t.deadline)
  const shown=filter==='done'?done:filter==='dated'?dated:open
  return <>
    <div className="w20-row"><h2>Tareas y plazos</h2><button className="solid" onClick={()=>{setFilter('pending');setEditor({})}} disabled={busy}><Plus/>Nueva tarea</button></div>
    {tasks.length>0&&<div className="w22-progress"><progress max={tasks.length} value={done.length} aria-label="Avance de tareas"/><span>{done.length} de {tasks.length} completadas</span></div>}
    <div className="w20-filters">{[['pending','Abiertas',open.length],['done','Terminadas',done.length],...(dated.length?[['dated','Con plazo',dated.length]]:[])].map(([k,label,n])=>
      <button key={k} aria-pressed={filter===k} onClick={()=>{setFilter(k);setEditor(null)}}>{label} <span>{n}</span></button>)}</div>
    {editor&&!editor.id&&<TaskForm busy={busy} key={editor.title||'new'} task={editor} save={save} files={files} close={()=>setEditor(null)}/>}
    <div className="w20-list">{shown.map((a,i)=>editor?.id===a.id?<TaskForm key={a.id} task={a} save={save} files={files} busy={busy} close={()=>setEditor(null)}/>:
      <article key={a.id} className={'w20-task '+(closed(a)?'done':'')}>
        {['radicado','respuesta'].includes(a.status)?<FileText/>:<button className="w20-tick" disabled={busy} aria-label={(closed(a)?'Reabrir ':'Completar ')+a.title} title={closed(a)?'Reabrir tarea':'Marcar como completada'} onClick={()=>run(()=>edit({actions:tasks.map(t=>t.id===a.id?{...t,status:closed(a)?'preparar':'completada'}:t)}))}>{closed(a)?<CheckCircle2/>:<Check/>}</button>}
        <button className="w20-task-body" onClick={()=>setEditor(a)}>
          {!closed(a)&&i===0&&<small>{a.deadline?(a.deadline<today()?'Plazo por revisar':'Fecha más próxima'):'Siguiente tarea'}</small>}
          <strong>{a.title}</strong>
          <span className="w20-meta"><span><UserRound/>{a.actor==='Ciudadano'?'Tú':a.actor}</span>{a.deadline?<span className={!closed(a)&&a.deadline<today()?'late':''}><CalendarDays/>{!closed(a)&&a.deadline<today()?'Fecha pasada · ':''}{dayText(a.deadline)}</span>:null}<span>{states[a.status]}</span></span>
          {a.deadline_source&&<span className="w20-source">Fuente de la fecha · {a.deadline_source}</span>}
          {unfinished(a.title)&&<span className="late">El texto parece incompleto. Revísalo antes de usarlo.</span>}
        </button>
        <div className="w22-actions">
        {a.deadline&&!closed(a)&&<button onClick={()=>calendarReminder(a.deadline)} aria-label={'Descargar fecha en calendario '+dayText(a.deadline)} title="Descargar esta fecha para tu calendario (.ics)"><CalendarPlus/></button>}
        <button title="Editar tarea" aria-label="Editar tarea" onClick={()=>setEditor(a)}><Pencil/></button></div>
      </article>)}</div>
    {!shown.length&&!editor&&<div className="w20-empty">{filter==='done'?'Aquí aparecerán las tareas que completes.':done.length?'No quedan tareas abiertas.':'Añade una tarea o toma una pregunta pendiente como punto de partida.'}</div>}
    {filter==='pending'&&issues.length>0&&<section className="w20-issues"><div className="w20-row"><h3>Por aclarar</h3><button onClick={()=>go('resumen')}>Ver fuentes <ArrowUpRight/></button></div>
      {issues.map((q,i)=><div key={i}><p>{q}</p><button onClick={()=>{setEditor({title:q.length<=300?q:''});window.scrollTo(0,0)}} title="Convertir en tarea" aria-label={'Crear tarea desde la pregunta '+(i+1)}><Plus/></button></div>)}
    </section>}
  </>
}
function Events({p,events,ideas,busy,run,edit}){
  const [draft,setDraft]=useState(null)
  return <>
    <div className="w20-row"><h2>Cronología</h2><button className="solid" onClick={()=>setDraft({})}><CalendarPlus/>Añadir fecha</button></div>
    {draft&&<form className="w20-form" key={draft.day||'new'} onSubmit={e=>{
      e.preventDefault();const item=Object.fromEntries(new FormData(e.currentTarget))
      run(async()=>{const entries=[...p.events];if(draft.index!=null)entries[draft.index]=item;else entries.push(item);await edit({events:entries});setDraft(null)})
    }}>
      <label>Fecha<input name="day" type="date" required defaultValue={draft.day}/></label>
      <label>Fuente<input name="source" required maxLength={300} defaultValue={draft.source} placeholder="Documento o relato"/></label>
      <label className="wide">Qué ocurrió o se anunció<textarea name="text" rows={3} required maxLength={500} defaultValue={draft.text} autoFocus/></label>
      <div className="wide w20-row"><button type="button" onClick={()=>setDraft(null)}>Cancelar</button><button className="solid" disabled={busy}>Guardar hecho</button></div>
    </form>}
    {!!ideas.length&&<div className="w20-ideas"><h3>Fechas mencionadas en el chat</h3><p>Comprueba qué pasó en cada fecha antes de incorporarla.</p>
      {ideas.map(x=><button key={x.day} onClick={()=>setDraft(x)}><CalendarDays/>{dayText(x.day)}<ChevronRight/></button>)}</div>}
    <Timeline items={events} pick={setDraft}/>
  </>
}
function Timeline({items,pick}){
  return items.length?<ol className="w20-events">{items.map((e,i)=><li key={i}><div className="w20-row"><time dateTime={e.day}>{dayText(e.day)}</time>{pick&&e.index!=null&&<button aria-label={'Editar hecho '+(i+1)} onClick={()=>pick(e)}><Pencil/></button>}</div><p>{e.text}</p><span>{e.source}</span></li>)}</ol>:<p className="w20-empty">Todavía no hay fechas registradas.</p>
}
function Strategy({group,source,choose,log,issue,go}){
  const turns=log?.id===source.id?log.turns:null
  const latest=turns?.filter(t=>t.route).at(-1)
  const previous=latest&&newerInput(turns,turns.lastIndexOf(latest))
  const valid=latest&&!previous&&!latest.excluded&&!latest.unverified_mail&&latest.answer
  const service=valid&&latest.service
  const broken=valid&&source.actions.some(a=>unfinished(a.title))
  return <>
    <h2>Orientación inicial</h2>
    {group.length>1&&<label className="w20-pick">Consulta de origen<select value={source.id} onChange={e=>choose(e.target.value)}>{group.map(x=><option key={x.id} value={x.id}>{x.title}</option>)}</select></label>}
    {source.kind==='linked'&&<p className="w20-info">Esta consulta tiene el mismo radicado. Su contenido se conserva aparte de la ficha principal.</p>}
    {issue?<p role="alert">{issue}</p>:!turns?<p role="status">Leyendo la consulta…</p>:previous?<>
      <p className="w20-info">La orientación anterior no incluye tus últimos mensajes. Puedes actualizarla desde la conversación.</p>
      <div className="w20-note"><small>Ficha actual del expediente</small>
        <p>{source.summary}</p>
        {source.actions.filter(a=>!closed(a)).slice(0,1).map(a=><p key={a.id}><strong>Siguiente tarea</strong><br/>{a.title}</p>)}
      </div>
    </>:valid?<>
      {broken&&<p role="alert" className="w20-info">El cierre está incompleto. Revisa el chat antes de tomar decisiones.</p>}
      <div className="w20-note"><small>Orientación generada por IA</small><Reply text={latest.answer}/></div>
      {!!latest.hits?.length&&<details><summary>Fuentes de la orientación ({latest.hits.length})</summary>{latest.hits.map((h,i)=><p key={i}>[{i+1}] {h.source} · {h.text}</p>)}</details>}
    </>:<p className="w20-empty">{latest?.excluded?'La orientación anterior contiene inconsistencias. Retoma la conversación para corregirla.':'Aún no se ha guardado una orientación para esta consulta.'}</p>}
    <Link className="solid" to={chatUrl(source.id)}>Continuar la conversación <ArrowUpRight/></Link>
    <div className="w20-service"><h3>Alcance y costo</h3><p>{oferta}</p>
      {service?<><strong>{service.name}</strong><p>{service.deliverable}</p><p>{Number.isSafeInteger(service.price_cop)?new Intl.NumberFormat('es-CO',{style:'currency',currency:'COP',maximumFractionDigits:0}).format(service.price_cop)+' COP':'Pendiente de cotización.'} No se ha contratado ningún servicio.</p></>:<p>No hay una cotización adicional.</p>}
      {!pilot&&<div className="w20-row"><Link to="/precios">Ver servicios y entregables <ArrowUpRight/></Link><button onClick={()=>go('revision')}>Revisión profesional <ArrowRight/></button></div>}
    </div>
  </>
}

export default function Seguimiento({data,item:p,thread,select,tab,go,children,busy,edit,run,uploadCase,exportCase,addProcess,files,upload}){
  const {user,logout}=useAuth()
  const [log,setLog]=useState(null)
  const [issue,setIssue]=useState('')
  const [search,setSearch]=useState('')
  const [copied,setCopied]=useState('')
  const [sheet,setSheet]=useState(false)
  const [menu,setMenu]=useState(false)
  const drawer=useRef(null)
  const [compact,setCompact]=useState(()=>window.matchMedia('(max-width:1020px)').matches)
  const [expanded,setExpanded]=useState(false)
  useEffect(()=>{
    const media=window.matchMedia('(max-width:1020px)')
    const resize=()=>{setCompact(media.matches);setExpanded(false);setMenu(false)}
    media.addEventListener('change',resize)
    return ()=>media.removeEventListener('change',resize)
  },[])
  useEffect(()=>{if(expanded)drawer.current?.showModal()},[expanded])
  const cases=getCases(data.processes)
  const chats=data.processes.filter(row=>row.has_chat||row.kind==='chat').reverse()
  const id=p?.id
  const group=p?data.processes.filter(r=>r.id===id||r.case_id===id):[]
  const source=group.find(r=>r.id===thread)||p
  const key=tab==='tramites'?'inicio':tab
  const visibleSections=sections.filter(([k])=>!pilot||k!=='revision')
  const listing=key==='casos'||key==='chats'||!p
  const rows=key==='chats'?chats:cases
  const matching=rows.filter(row=>(row.title+' '+row.reference+' '+row.authority).toLocaleLowerCase().includes(search.toLocaleLowerCase().trim()))
  const switchTo=t=>{setSearch('');setMenu(false);drawer.current?.close();go(t)}
  const open=(item,t='inicio')=>{select(item.id);switchTo(t)}
  const active=key==='estrategia'?source?.id:id
  useEffect(()=>{
    setLog(null);setIssue('');setCopied('')
    if(!active||listing)return
    const ctrl=new AbortController()
    fetch('/api/chat/lina?thread='+encodeURIComponent(active),{headers:{Authorization:'Bearer '+user.token},signal:ctrl.signal})
    .then(async r=>{if(!r.ok)throw Error();const body=await r.json();if(!ctrl.signal.aborted)setLog({id:active,turns:body.turns})})
    .catch(()=>{if(!ctrl.signal.aborted)setIssue('No se pudo leer el chat. Vuelve a abrir el expediente.')})
    return ()=>ctrl.abort()
  },[active,user.token,listing])
  const events=[...(p?.events||[]).map((e,index)=>({...e,index})),...(p?.actions||[]).filter(a=>a.submitted_at).map(a=>({day:a.submitted_at,text:a.title,source:'Radicación registrada'}))].sort((a,b)=>b.day.localeCompare(a.day))
  const ideas=candidates(log&&log.id===id?log.turns:[],events)
  const deadlines=(p?.actions||[]).filter(a=>!closed(a)&&a.deadline).sort(dateOrder)
  const linked=group.filter(x=>x.kind==='linked')
  const copy=async()=>{try{await navigator.clipboard.writeText(p.reference);setCopied('Copiado')}catch{setCopied('Selecciona el número para copiarlo')}setTimeout(()=>setCopied(''),2600)}
  const workKey=id+':'+key
  const view=key==='inicio'?<Work p={p} run={run} files={files} busy={busy} edit={edit} go={switchTo}/>:
    key==='cronologia'?<Events p={p} events={events} ideas={ideas} busy={busy} edit={edit} run={run}/>:
    key==='estrategia'?<Strategy group={group} source={source} choose={select} log={log} issue={issue} go={switchTo}/>:
    <><h2>{sections.find(s=>s[0]===key)?.[1]}</h2>{children}</>
  const activeLabel=key==='chats'?'Conversaciones':listing?'Expedientes':visibleSections.find(([k])=>key===k)?.[1]
  const rail=mobile=><div className="w22-rail">
    <div className="w22-identity">
      <Link to="/" className="w20-brand" aria-label="Defiéndete"><Logo size={39}/></Link>
      {mobile&&<button onClick={()=>drawer.current.close()} aria-label="Cerrar menú"><X/></button>}
    </div>
    <Link className="w22-new" to="/caso?actuacion="><Plus/> Nueva consulta</Link>
    <nav aria-label="Mi espacio" className="w22-primary">
      <button aria-current={key!=='chats'?'page':undefined} onClick={()=>switchTo(p?'inicio':'casos')}><FolderOpen/>Mi expediente</button>
      <button aria-current={key==='chats'?'page':undefined} onClick={()=>switchTo('chats')}><MessagesSquare/>Conversaciones</button>
    </nav>
    {p&&<><span className="w22-label">Expediente activo</span>
      <nav className={mobile?'w22-drawer-tabs':'w20-tabs'} aria-label="Secciones del expediente">{visibleSections.map(([k,title,Icon])=>
        <button key={k} aria-current={!listing&&key===k?'page':undefined} onClick={()=>switchTo(k)}><Icon/>{title}</button>)}
      </nav></>}
    <div className="w20-user" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setMenu(false)}}>
      <button onClick={()=>setMenu(!menu)} aria-label="Opciones de cuenta" aria-expanded={menu}><b aria-hidden="true"><UserRound/></b>
      <span><strong>{user.nombre}</strong><small>{pilot?'Acceso por invitación':'Cuenta personal'}</small></span><ChevronUp/></button>
      {menu&&<section>
        <button onClick={()=>switchTo('casos')}><FolderOpen/>Gestionar casos</button>
        {!pilot&&<Link to="/"><ArrowUpRight/>Página de inicio</Link>}
        {pilot&&<small id="exit-note">Al cerrar la sesión o el conector, pierdes el acceso al expediente.</small>}
        <button onClick={logout} aria-describedby={pilot?'exit-note':undefined}><LogOut/>Cerrar sesión</button></section>}
    </div>
  </div>
  return <div className="w20" onKeyDown={e=>{if(e.key==='Escape')setMenu(false)}}>
    {!compact?<header className="w20-top">{rail(false)}</header>:<>
    <div className="w22-small">
      <button onClick={()=>{setMenu(false);setExpanded(true)}} aria-label="Abrir menú"><Menu/></button>
      <Link to="/" className="w20-brand" aria-label="Defiéndete"><Logo size={32}/></Link>
      <Link to="/caso?actuacion="><Plus/>Consulta</Link>
    </div>
    {expanded&&<dialog aria-label="Navegación" onClose={()=>setExpanded(false)} className="w22-drawer" ref={drawer} onClick={e=>{if(e.target===e.currentTarget)drawer.current.close()}}>{rail(true)}</dialog>}</>}
    <main>
      <header className="w22-bar">
        <div className="w20-width">
          <span className="w22-path"><button aria-label="Mi espacio" onClick={()=>switchTo(p?'inicio':'casos')}><PanelLeft/>Mi espacio</button><ChevronRight/>{activeLabel}</span>
          {!listing&&<div className="w20-switch">
            {cases.length>1&&<button onClick={()=>switchTo('casos')}><FolderOpen/>Cambiar de caso</button>}
            <button className="outline" onClick={()=>setSheet(true)}><FileText/>Preparar ficha</button>
          </div>}
        </div>
      </header>
      <div className="w20-width">
    {listing?<section className="w20-library">
      {p&&<button onClick={()=>switchTo('inicio')}><ArrowLeft/> Volver al expediente</button>}
      <div className="w20-row"><h1>{key==='chats'?'Conversaciones':cases.length>1?'Mis casos':'Mi expediente'}</h1>
        {rows.length>0&&<label className="w20-search"><Search/><input type="search" placeholder="Buscar por nombre o radicado" aria-label="Buscar por nombre o radicado" value={search} onChange={e=>setSearch(e.target.value)}/></label>}
      </div>
      <div className="w20-library-list">
      {matching.map(row=>{
        const Icon=key==='chats'?MessagesSquare:FolderOpen
        const parent=cases.find(x=>x.id===row.case_id)
        const label=<><Icon/><div><strong>{row.title}</strong><span>{key==='chats'?(parent?'Expediente · '+parent.title:'Consulta independiente'):(row.authority||row.verification)}</span>{row.reference&&<small>Rad. {row.reference}</small>}</div><ArrowUpRight/></>
        return key==='chats'?<Link key={row.id} to={chatUrl(row.id)}>{label}</Link>:<button key={row.id} onClick={()=>open(row)}>{label}</button>
      })}
      {!matching.length&&<p className="w20-empty">{search?'Sin coincidencias. Intenta con otra palabra.':key==='chats'?'Aquí podrás retomar cada conversación.':'Crea tu primer caso o empieza con una consulta gratuita.'}</p>}
      </div>
      {key!=='chats'&&<>
        <form onSubmit={addProcess} className="w20-add"><input name="title" required maxLength={200} placeholder="Nombre del nuevo caso" aria-label="Nombre del nuevo caso"/><button className="solid" disabled={busy}><Plus/>Crear caso</button></form>
        <div className="w20-tools">{!pilot&&<label className="outline"><Upload/>Importar expediente<input type="file" accept=".json" onChange={uploadCase} disabled={busy}/></label>}
        {!!cases.length&&<button className="outline" onClick={exportCase}><Download/>Exportar casos</button>}</div>
      </>}
    </section>:<>
      <div className="w20-hero">
        <div className="w20-hero-top">
          <span><FolderOpen/>Expediente</span>
          <span className="w20-status">{p.verification||'Por verificar'}</span>
        </div>
        <h1>{p.title}</h1>
        <div className="w20-data">
          {p.reference&&<button onClick={copy} aria-label="Copiar radicado" title="Copiar radicado"><span>Rad. {p.reference}</span><Copy/><span role="status">{copied}</span></button>}
          {p.authority&&<span><Landmark/>{p.authority}</span>}
        </div>
      </div>
      {sheet&&<Ficha item={p} events={events} files={files} exit={()=>setSheet(false)}/>}
      <div className="w20-mobile-nav">
        <select aria-label="Sección del expediente" value={key} onChange={e=>switchTo(e.target.value)}>
          {visibleSections.map(([k,title])=><option value={k} key={k}>{title}</option>)}
        </select><ChevronDown aria-hidden="true"/>
      </div>
      <div className="w20-grid">
        <section className="w20-body" key={workKey}>{view}</section>
        <aside className="w20-side">
          {key==='inicio'&&<section>
            <div className="w20-row"><h3><CalendarClock/>Fechas clave</h3><button aria-label="Ver cronología" onClick={()=>switchTo('cronologia')}><ArrowUpRight/></button></div>
            {deadlines.length>0&&<div className="w20-dates">{deadlines.slice(0,2).map(a=><div key={a.id}><b className={a.deadline<today()?'late':''}>{dayText(a.deadline)} · Fecha límite</b><p>{a.title}</p></div>)}</div>}
            {events.length>0?<Timeline items={events.slice(0,2)}/>:ideas.length>0?<div className="w20-dates"><span>Del chat · Sin confirmar</span>{ideas.slice(-3).map(x=><button key={x.day} onClick={()=>switchTo('cronologia')}><CalendarDays/>{dayText(x.day)}<ChevronRight/></button>)}</div>:!deadlines.length?<p>Registra las fechas que encuentres en tus documentos.</p>:null}
            <button onClick={()=>switchTo('cronologia')}>{events.length?'Ver cronología':ideas.length?'Revisar fechas':'Registrar una fecha'}<ArrowRight/></button>
          </section>}
          {key!=='inicio'&&<section><div className="w20-row"><h3>Ficha del expediente</h3><button onClick={()=>{switchTo('resumen');requestAnimationFrame(()=>{const d=document.querySelector('.w20-body .exp-summary details');if(d){d.open=true;d.scrollIntoView({block:'start'})}})}} aria-label="Editar datos del caso"><Pencil/></button></div>
            <small>Tu papel</small><p>{p.role||'Por confirmar'}</p><small>Autoridad</small><p>{p.authority||'Por confirmar'}</p>
            <button onClick={()=>switchTo('inicio')}><ArrowLeft/>Plan de trabajo</button>
          </section>}
          {key!=='pruebas'&&<section><div className="w20-row"><h3><Paperclip/>Documentos</h3></div><p>{files.length?files.length+' '+(files.length===1?'archivo vinculado':'archivos vinculados'):'Puedes registrar las referencias de tus documentos en Hechos y fuentes.'}</p>
             {!pilot&&<label className="outline"><Upload/>Subir documento<input type="file" onChange={upload} disabled={busy}/></label>}
             {files.length>0&&<button onClick={()=>switchTo('pruebas')}>Ver archivos<ArrowRight/></button>}
          </section>}
          <section><h3><MessagesSquare/>Consultas del caso</h3>
            {group.filter(x=>x.has_chat).map((x,i)=><Link className="w20-chat" key={x.id} to={chatUrl(x.id)}><MessagesSquare/><span>{x.kind==='linked'?x.title:'Conversación principal'}</span><ArrowUpRight/></Link>)}
            {!p.has_chat&&<Link to={chatUrl(id)}>Consultar sobre este caso <ArrowRight/></Link>}
            {linked.length>0&&<p>Las consultas del mismo radicado conservan su propio historial.</p>}
          </section>
        </aside>
      </div>
    </>}
      </div>
    </main>
  </div>
}
