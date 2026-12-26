import {useState,useRef} from 'react'
import {Link,useNavigate} from 'react-router-dom'
import {ArrowUpRight,ArrowRight,Scale,FileText,CalendarDays,MessagesSquare,CornerDownRight} from 'lucide-react'
import {activeDraftId,clearDraft,readDraft,startDraft} from './draft'
import Logo from '../components/ui/Logo'
import art from '../assets/expediente.webp'
import './Landing.css'

const ideas=[
 ['Recibí una citación','Recibí una citación y quiero entender qué debo revisar primero. '],
 ['Me están cobrando','Me están cobrando una deuda y quiero aclarar el saldo. '],
 ['Necesito hacer un reclamo','Necesito presentar un reclamo porque ']
]
const guide=[
 [MessagesSquare,'Cuenta lo que pasó','Empieza por lo que te preocupa. La primera orientación con IA es gratuita y puedes hacerla sin registrarte.'],
 [FileText,'Revisa tu expediente','Guarda tu consulta en una cuenta. Comprueba quién interviene, corrige los hechos y adjunta tus documentos.'],
 [CalendarDays,'Decide cómo avanzar','Organiza tareas y fechas. Si necesitas apoyo profesional, revisa el alcance antes de compartir tu información.']
]
export default function Landing({invitation}){
  const [text,setText]=useState(()=>{const id=activeDraftId();return id?readDraft(id):''})
  const [composeOpen,setComposeOpen]=useState(false)
  const navigate=useNavigate(), field=useRef(null), opener=useRef(null)
  const blocked=invitation&&(!invitation.ready||invitation.loading||invitation.joining)
  const expanded=Boolean(invitation||composeOpen)
  function toggleCompose(){
    const next=!composeOpen
    setComposeOpen(next)
    if(next)requestAnimationFrame(()=>field.current?.focus())
  }
  function send(e){
    e.preventDefault()
    if(blocked)return
    const t=text.trim()
    if(invitation)return invitation.enter(t)
    if(!t)return field.current.focus()
    navigate('/caso',{state:{draftId:startDraft(t)}})
  }
  return <main className="portada20">
    {invitation&&<header className="p20-width"><Logo size={40}/><a href="#metodo">Cómo funciona</a><a href="#privacidad">Privacidad</a></header>}
    <section className="p20-width p20-intro">
      <div className="p20-copy">
        <div className="p20-eyebrow"><span/>Orientación jurídica en Colombia</div>
        <h1>Tener la razón<br/>no basta. <em>Hay que<br className="p20-mobile-hide"/> saber defenderla.</em></h1>
        <p>Cuéntanos qué pasó. Te ayudamos a ordenar los hechos, identificar qué falta y decidir por dónde empezar.</p>
        {!invitation&&<button ref={opener} type="button" className="p20-mobile-open" aria-expanded={expanded}
          aria-controls="p20-composer" onClick={toggleCompose}>
          {expanded?'Ocultar consulta':'Cuéntale a Lina qué pasó'} <ArrowRight size={18}/>
        </button>}
        <form id="p20-composer" onSubmit={send} className={'p20-compose '+(expanded?'is-open':'')}>
          <textarea ref={field} aria-label="¿Qué te preocupa?" maxLength={4500} rows={2} value={text} placeholder="Escribe tu situación con tus propias palabras…" onChange={e=>{const value=e.target.value;setText(value);if(value)startDraft(value);else clearDraft(activeDraftId())}}
            onKeyDown={e=>{
              if(e.key==='Escape'&&!invitation){e.preventDefault();setComposeOpen(false);opener.current?.focus()}
              else if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing)send(e)
            }}/>
          <div><span><Scale size={17}/> {invitation?'Solo datos ficticios':'Consulta gratuita con IA'}</span>
            <button disabled={blocked}>{invitation?.joining?'Entrando…':invitation?'Entrar al piloto':'Iniciar consulta'} <ArrowUpRight size={18}/></button></div>
        </form>
        {invitation?<p id="privacidad">{invitation.notice||'Acceso temporal por invitación. Usa únicamente casos ficticios y evita datos personales.'}</p>:
        <div className="p20-ideas">{ideas.map(([title,value])=><button key={title} type="button" onClick={()=>{if(!text.trim()||ideas.some(i=>i[1]===text))setText(value);field.current.focus()}}>{title}</button>)}</div>}
      </div>
      <div className="p20-art"><img src={art} alt="Una escalera de papel se abre entre las montañas de Bogotá" fetchPriority="high"/></div>
    </section>
    <section className="p20-guide" id="metodo"><div className="p20-width">
      <div className="p20-eyebrow"><span/>Cómo funciona</div>
      <h2>De la primera pregunta al <em>siguiente paso.</em></h2>
      <div className="p20-trio">{guide.map(([Icon,title,desc],i)=><article key={title}><div><Icon size={27} strokeWidth={1.45}/>0{i+1}</div><h3>{title}</h3><p>{desc}</p></article>)}</div>
      {!invitation&&<Link to="/de-que-se-trata">Conoce el proceso <ArrowRight size={17}/></Link>}
    </div></section>
    {!invitation&&<section className="p20-width p20-end"><h2>¿Ya tienes un caso?</h2><Link to="/dashboard"><CornerDownRight size={22}/> Volver a mi expediente</Link></section>}
  </main>
}
