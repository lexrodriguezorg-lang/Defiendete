import {useState,useEffect} from 'react'
import {Link} from 'react-router-dom'
import {LayoutDashboard,FolderOpen,CalendarDays,ListChecks,Files,MessagesSquare,Scale,ArrowUpRight,ArrowRight,Plus,LogOut,Clock3,UserRoundCheck,BookOpen,Download,Upload,ChevronRight} from 'lucide-react'
import {useAuth,pilot} from '../context/AuthContext'
import {Reply} from './Caso'
import Logo from '../components/ui/Logo'
import './Seguimiento.css'

const day=s=>s?new Date(s+'T12:00:00').toLocaleDateString('es-CO',{day:'numeric',month:'short',year:'numeric'}):'Sin fecha'
const menu=[
  ['inicio','Resumen',LayoutDashboard],['casos','Mis casos',FolderOpen],['chats','Conversaciones',MessagesSquare],
  ['estrategia','Estrategia y costo',Scale],['resumen','Hechos y fuentes',BookOpen],
  ['cronologia','Cronología',Clock3],['tramites','Tareas y plazos',ListChecks],
  ['pruebas','Documentos',Files],['revision','Revisión profesional',UserRoundCheck]
]

export default function Seguimiento({data,item:p,select,tab,go,children,busy,edit,run,uploadCase,exportCase,addProcess}){
  const {user,logout}=useAuth()
  const [log,setLog]=useState(null)
  const [issue,setIssue]=useState('')
  const cases=data.processes.filter(row=>row.kind!=="chat")
  const chats=data.processes.filter(row=>row.has_chat||row.kind==="chat").reverse()
  const id=p?.id
  const chat='/caso?actuacion='+encodeURIComponent(id||'')
  const open=(item,section='inicio')=>{select(item.id);go(section)}
  useEffect(()=>{
    setLog(null);setIssue('')
    if(!id)return
    const ctrl=new AbortController()
    fetch('/api/chat/lina?thread='+encodeURIComponent(id),{headers:{Authorization:'Bearer '+user.token},signal:ctrl.signal})
    .then(async r=>{if(!r.ok)throw Error();const body=await r.json();if(!ctrl.signal.aborted)setLog({id,turns:body.turns})})
    .catch(()=>{if(!ctrl.signal.aborted)setIssue('No se pudo leer la conversación. Vuelve a abrir el caso.')})
    return ()=>ctrl.abort()
  },[id,user.token])
  const turns=log?.id===id?log.turns:[]
  const latest=turns.filter(t=>t.route).at(-1)
  const route=latest&&!latest.excluded&&!latest.unverified_mail&&latest.answer?latest:null
  const actions=(p?.actions||[]).filter(a=>a.status!=='respuesta').sort((a,b)=>(a.deadline||'z').localeCompare(b.deadline||'z'))
  const dates=actions.filter(a=>a.deadline)
  const events=[...(p?.events||[]),...(p?.actions||[]).filter(a=>a.submitted_at).map(a=>({day:a.submitted_at,text:a.title,source:'Radicación registrada'}))].sort((a,b)=>b.day.localeCompare(a.day))
  const files=data.files.filter(f=>p?.sources?.some(s=>s.startsWith('Archivo '+f.id+' ')))
  const focus=actions[0]?.title||p?.pending?.[0]
  const service=route?.service
  const strategy=<section className="dd-card dd-strategy">
    <div className="dd-row"><h2>Tu estrategia inicial</h2><Scale size={20}/></div>
    {issue?<p role="alert">{issue}</p>:!log?<p>Cargando orientación…</p>:route?<>
      {route.organized&&<p>Revisa el <button onClick={()=>go('inicio')}>resumen del caso</button> y corrige cualquier dato en Hechos y fuentes.</p>}
      {route.organized&&p.summary?<><h3>Situación</h3><p>{p.summary}</p>
        {p.pending.length>0&&<><h3>Por confirmar y reunir</h3>{p.pending.map((x,i)=><p key={i}>{x}</p>)}</>}
        {actions.length>0&&<><h3>Próximos pasos</h3>{actions.map(a=><p key={a.id}>{a.title}</p>)}</>}</>:<Reply text={route.answer}/>}
      {!!route.hits?.length&&<details><summary>Fuentes de esta orientación ({route.hits.length})</summary>
        {route.hits.map((h,i)=><p key={i}><b>[{i+1}] {h.source}</b> · {h.text}</p>)}</details>}
      <hr/><h3>Alcance y costo</h3><p>Primera orientación · Gratuita</p>
      {service?<><strong>{service.name}</strong><p>{service.deliverable}</p><p>{Number.isSafeInteger(service.price_cop)?new Intl.NumberFormat('es-CO',{style:'currency',currency:'COP',maximumFractionDigits:0}).format(service.price_cop)+' COP':'Precio pendiente de tarifa autorizada.'} No se ha contratado ningún servicio.</p></>:<p>No hay un servicio adicional cotizado.</p>}
      <Link to={chat}>Revisar la conversación y valorar la orientación <ArrowRight/></Link>
    </>:<><p>{turns.some(t=>t.route&&t.excluded)?"La orientación anterior tiene inconsistencias y quedó fuera de la estrategia.":"Todavía no hay una ruta guardada."} Revisa el contexto y elige «Ver mis próximos pasos».</p><Link to={chat}>Abrir consulta <ArrowRight/></Link></>}
  </section>
  return <div className="dd">
    <aside>
      <Logo size={37}/>
      <nav aria-label="Panel ciudadano">{menu.filter(([key])=>!pilot||key!=='revision').map(([key,label,Icon])=>
        <button key={key} aria-current={tab===key?'page':undefined} disabled={!p&&!['casos','chats'].includes(key)} onClick={()=>go(key)}>
          <Icon/>{label}{key==='casos'&&<span>{cases.length}</span>}{key==='tramites'&&actions.length>0&&<span>{actions.length}</span>}
        </button>)}</nav>
      <div className="dd-person"><b>{user.nombre.slice(0,1).toUpperCase()}</b><div>{user.nombre}<small>{pilot?'Cuenta temporal':'Cuenta personal'}</small></div><button aria-label="Cerrar sesión" onClick={logout}><LogOut/></button></div>
    </aside>
    <div className="dd-content">
      <div className="dd-top"><span>Mi espacio <ChevronRight/> {menu.find(([k])=>k===tab)?.[1]}</span>
        <Link to="/caso?actuacion="><Plus/> Nueva consulta</Link></div>
      <div className="dd-page">
        {tab==='chats'?<><h1>Conversaciones</h1><p>Retoma una consulta o revisa el diálogo de un caso.</p>
          <section className="dd-card">{chats.map(row=><Link className="dd-case" key={row.id} to={'/caso?actuacion='+encodeURIComponent(row.id)}>
            <MessagesSquare/><div><strong>{row.title}</strong><small>{row.kind==='chat'?'Consulta':'Vinculada a un caso'}</small></div><ArrowRight/></Link>)}
            {!chats.length&&<Link to="/caso?actuacion=">Iniciar consulta <ArrowRight/></Link>}</section></>:tab==='casos'||!p?<><h1>Mis casos</h1>
          <p>Elige un caso para consultar su historia, documentos y tareas.</p>
          <section className="dd-card">{cases.map(row=><button className="dd-case" key={row.id} onClick={()=>open(row)}>
            <FolderOpen/><div><strong>{row.title}</strong><small>{row.authority||row.verification}</small></div><ArrowRight/></button>)}
            {!cases.length&&<Link to="/caso?actuacion=">Iniciar mi primera consulta <ArrowRight/></Link>}
            <form onSubmit={addProcess}><input name="title" required maxLength={200} placeholder="Nombre del nuevo caso" aria-label="Nombre del nuevo caso"/><button disabled={busy}><Plus/>Añadir caso</button></form>
          </section>
          <div className="dd-tools">{!pilot&&<label><Upload/>Incorporar expediente<input hidden type="file" accept=".json" onChange={uploadCase} disabled={busy}/></label>}
          {!!p&&<button onClick={exportCase}><Download/>Exportar organización</button>}</div>
        </>:<>
          <div className="dd-row"><small>{p.authority||'Consulta ciudadana'}</small>
          {cases.length>1&&<select aria-label="Cambiar de caso" value={id} onChange={e=>open({id:e.target.value})}>{cases.map(c=><option key={c.id} value={c.id}>{c.title}</option>)}</select>}</div>
          <h1>{p.title}</h1>
          <div className="dd-sub"><span>{p.verification}</span>{p.reference&&<span>Rad. {p.reference}</span>}{p.role&&p.role!=='Por confirmar'&&<span>{p.role}</span>}</div>
          <div className="dd-grid">
            <div>
              {tab==='inicio'?<>
                <section className="dd-focus">
                  <small><CalendarDays/> Próximo paso</small>
                  <h2>{focus|| (route?'Revisa tu orientación':'Completa el contexto de tu caso')}</h2>
                  {dates.length>0&&<p>{day(dates[0].deadline)} · {dates[0].deadline_source}</p>}
                  <button onClick={()=>go(actions.length?'tramites':p.pending.length?'resumen':route?'estrategia':'resumen')}>{actions.length?'Organizar tareas':p.pending.length?'Revisar pendientes':route?'Ver estrategia y costo':'Revisar hechos'} <ArrowRight/></button>
                </section>
                <section className="dd-card"><div className="dd-row"><h2>El caso en breve</h2><button onClick={()=>go('resumen')}>Editar <ArrowUpRight/></button></div>
                  <p className="dd-story">{p.summary||'Aún no has registrado un relato.'}</p>
                  {!!p.pending.length&&<><h3>Falta confirmar</h3>{p.pending.map((x,i)=><p key={i}>· {x}</p>)}</>}
                </section>
                <section className="dd-card"><div className="dd-row"><h2>Últimos hechos</h2><button onClick={()=>go('cronologia')}>Cronología <ArrowRight/></button></div><Timeline items={events.slice(0,3)}/></section>
              </>:tab==='estrategia'?strategy:tab==='cronologia'?<section className="dd-card">
                <h2>Cronología</h2><p>Registra hechos y fechas según la fuente. Distingue lo previsto de lo que efectivamente ocurrió.</p>
                <form key={id+data.revision} onSubmit={e=>{e.preventDefault();const entry=Object.fromEntries(new FormData(e.currentTarget));run(()=>edit({events:[...(p.events||[]),entry]}))}}>
                  <input aria-label="Fecha del hecho" name="day" type="date" required/>
                  <input aria-label="Hecho" name="text" required maxLength={500} placeholder="Qué ocurrió o se anunció"/>
                  <input aria-label="Fuente del hecho" name="source" required maxLength={300} placeholder="Fuente o declaración"/>
                  <button disabled={busy}><Plus/>Guardar hecho</button>
                </form>
                <Timeline items={events}/>
              </section>:children}
            </div>
            <div>
              <section className="dd-card dd-lina"><MessagesSquare/><h2>Conversación</h2><p>Retoma esta consulta con su contexto o aclara un dato que cambió.</p>
                <Link to={chat}>Abrir conversación <ArrowRight/></Link></section>
              <section className="dd-card dd-count"><h3>Seguimiento</h3>
                {[[ListChecks,'Tareas abiertas',actions.length,'tramites'],[CalendarDays,'Fechas límite',dates.length,'tramites'],[Files,'Archivos del caso',files.length,'pruebas'],[Clock3,'Hechos registrados',events.length,'cronologia']].map(([Icon,label,count,key])=>
                  <button key={label} onClick={()=>go(key)}><Icon/>{label}<b>{count}</b></button>)}
              </section>
              {tab!=='estrategia'&&<section className="dd-card"><h3>Estrategia y costo</h3><p>{service?.name|| (route?'Orientación inicial gratuita':'Sin orientación guardada')}</p><button onClick={()=>go('estrategia')}>Revisar alcance <ArrowRight/></button></section>}
              {pilot&&<p className="dd-muted">Piloto temporal · Al cerrar el servidor se pierde el acceso a estos datos.</p>}
            </div>
          </div>
        </>}
      </div>
    </div>
  </div>
}

function Timeline({items}){
  return items.length?items.map((x,i)=><div key={i} className="dd-event"><small>{day(x.day)}</small><p>{x.text}</p><small>{x.source}</small></div>):<p>Aún no hay hechos fechados en este caso.</p>
}
