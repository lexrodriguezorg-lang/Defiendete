import {useState,useRef,useEffect} from 'react'
import {Link} from 'react-router-dom'
import {ArrowUpRight,ArrowRight,ArrowLeft} from 'lucide-react'
import {oferta} from './oferta'
import Logo from '../components/ui/Logo'
import Luz from '../components/Luz'
import {ConsultationLink} from '../components/SiteLayout'
import ConsultaInicio,{ChatLauncher} from './ConsultaInicio'
import Metodo,{Profesionales} from './Metodo'
import {useAuth} from '../context/AuthContext'
import justice from '../assets/justicia.webp'
import knight from '../assets/estrategia.webp'
import scale from '../assets/revision.webp'
import './Landing.css'

const scenes=[
  {name:'Orientación',photo:justice,kicker:'Primera orientación gratuita',lines:['En Colombia, tener','la razón no basta.','Hay que saber','defenderla.'],
   text:'Cuéntanos qué te pasó. Te ayudamos a ordenar los hechos, aclarar tus dudas y entender qué puedes hacer ahora.'},
  {name:'Estrategia',photo:knight,kicker:'Estrategia y documentos',lines:['Primero,','tu historia.','Después,','una ruta.'],
   text:oferta,link:'/precios',button:'Servicios y precios'},
  {name:'Abogados',photo:scale,kicker:'Para abogados',lines:['Multiplica','tu capacidad,','no tu jornada.'],
   text:'Recibe los hechos en orden y revisa los soportes del cliente. Concentra tu tiempo en la estrategia y la defensa.',link:'/abogados',button:'Conoce el modelo'}
]
function Welcome({invitation}){
  return <main className="df-site df-invite">
    <div className="df-width"><Logo size={45}/>
      <h1>En Colombia, tener la razón no basta. <em>Hay que saber defenderla.</em></h1>
      <p>Usa únicamente datos ficticios y una contraseña exclusiva. Los mensajes pasan por Cloudflare y el equipo del organizador podría leerlos. Las cuentas y consultas duran hasta que se apague el servidor.</p>
      <p>La orientación usa IA y puede contener errores. Esta consulta por texto es gratuita y no accede a tu correo ni a tus archivos.</p>
      {invitation.notice&&<p role="alert">{invitation.notice}</p>}
      <button className="df-cta" onClick={()=>invitation.enter('')} disabled={!invitation.ready||invitation.loading||invitation.joining}>{invitation.joining?'Entrando…':'Abrir mi consulta'} <ArrowUpRight size={19}/></button>
      {!invitation.ready&&<p>Abre la invitación completa, incluida la parte después de #.</p>}
    </div>
  </main>
}
export default function Landing({invitation}){
  const [n,setN]=useState(0)
  const [draft,setDraft]=useState('')
  const {user}=useAuth()
  const lawyer=user?.role==='abogado'
  const swipe=useRef(null)
  const chat=useRef(null)
  const [chatOpen,setChatOpen]=useState(false)
  const openChat=()=>setChatOpen(true)
  const current=scenes[n]
  function next(step){setN(i=>(i+scenes.length+step)%scenes.length)}
  function swipeEnd(e){
    const pt=swipe.current
    swipe.current=null
    if(!pt||!e.changedTouches.length)return
    const {clientX,clientY}=e.changedTouches[0],dx=clientX-pt.clientX
    if(Math.abs(dx)>54&&Math.abs(dx)>1.8*Math.abs(clientY-pt.clientY))next(dx>0?-1:1)
  }
  useEffect(()=>{
    function keys(e){
      if(invitation||e.metaKey||e.ctrlKey||e.altKey||window.scrollY>innerHeight*.72||e.target.closest('input,textarea,select,dialog,header,details,.talk24'))return
      if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();next(e.key==='ArrowRight'?1:-1)}
    }
    window.addEventListener('keydown',keys)
    return ()=>window.removeEventListener('keydown',keys)
  },[invitation])
  if(invitation)return <Welcome invitation={invitation}/>
  return <main className="cinema">
    <section className="stage22" data-scene={n} aria-label="Servicios de Defiéndete" onTouchStart={e=>{swipe.current=!e.target.closest('textarea,button,a,form')&&e.touches.length===1?e.touches[0]:null}} onTouchEnd={swipeEnd}>
      <div className="studio22" aria-hidden="true">
        {scenes.map(({photo},i)=><img key={i} alt="" src={photo} fetchpriority={i===0?'high':'low'} data-on={n===i} draggable={false}/>)}
      </div>
      <Luz/>
      <div className="df-width stage-body">
        <div className="stage-title">
          <div aria-live="polite" aria-atomic="true"><div key={n} className="stage-message">
            <div className="tag22"><span/>{current.kicker}</div>
            <h1 aria-label={current.lines.join(' ')}>{current.lines.map((line,i)=><span key={line}><b style={{'--i':i}}>{line}{' '}</b></span>)}</h1>
            <p>{current.text}</p>
          </div>
          </div>
          <div className="stage-actions">
            {current.link?<Link className="df-cta" to={current.link}>{current.button}<ArrowUpRight size={21}/></Link>
              :lawyer?<ConsultationLink/>:<>
                <button type="button" className="df-cta start24" onClick={openChat} aria-haspopup="dialog" aria-controls="chat24">Consultar gratis <ArrowRight size={19}/></button>
                <ConsultaInicio value={draft} onChange={setDraft}/>
              </>}
          </div>
        </div>
      </div>
      <div className="df-width stage-foot">
        <nav className="stage-chapters" aria-label="Elegir escena">{scenes.map(({name},i)=><button key={name} onClick={()=>setN(i)} aria-pressed={n===i}><small>0{i+1}</small><span>{name}</span></button>)}</nav>
        <div className="stage-arrows"><button aria-label="Escena anterior" onClick={()=>next(-1)}><ArrowLeft/></button><button aria-label="Escena siguiente" onClick={()=>next(1)}><ArrowRight/></button></div>
      </div>
    </section>
    <Metodo/>
    <Profesionales/>
    <section className="close23 paper23" aria-labelledby="close-title">
      <Luz/>
      <div className="inner23">
        <h2 id="close-title">Miles no hacen nada porque no saben qué hacer. <em>Tú ya no eres uno.</em></h2>
        {lawyer?<ConsultationLink/>:<ConsultaInicio closing value={draft} onChange={setDraft}/>}
      </div>
    </section>
    {!lawyer&&<ChatLauncher value={draft} onChange={setDraft} invite={n===0} chat={chat} open={openChat} isOpen={chatOpen} close={()=>setChatOpen(false)}/>}
  </main>
}
