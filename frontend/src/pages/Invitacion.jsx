import { ArrowRight, ShieldCheck } from 'lucide-react'
import Logo from '../components/ui/Logo'

function Balanza(){
  return <svg aria-hidden="true" viewBox="0 0 400 400" className="ln-art">
    <defs>
      <linearGradient id="cobre" x2="1" y2=".4"><stop stopColor="#083e40"/><stop offset=".54" stopColor="#238578"/><stop offset="1" stopColor="#095456"/></linearGradient>
    </defs>
    <circle cx="200" cy="200" r="174" fill="#dceee8"/>
    <g fill="none" stroke="#77b5a7" strokeWidth=".7">
      {Array.from({length:33},(_,i)=><ellipse key={i} cx="200" cy="200" rx={180-i*2} ry="180" transform={`rotate(${i*4} 200 200)`}/>)}
    </g>
    <g fill="url(#cobre)">
      <path d="M197 87L191 300Q189 314 142 319V325H258V319Q211 314 209 300L203 87Z"/>
      <path d="M72 141Q111 138 196 110L327 91L328 98Q273 102 201 123Q136 131 72 147Z"/>
      {[ [95,140],[305,98] ].map(([x,y])=><g key={x} transform={`translate(${x} ${y})`}>
        <path d="M-60 107L0 0L60 107M0 0V107" stroke="#105757" strokeWidth="2" fill="none"/>
        <circle r="5"/>
        <path d="M-65 105Q0 181 65 105Z"/>
        <path d="M-59 109H59" stroke="#a1ddcc"/>
      </g>)}
      <circle cx="200" cy="116" r="13" stroke="#def2e9" strokeWidth="3"/>
      <path d="M200 62L209 82L200 98L191 82Z"/>
    </g>
  </svg>
}

export default function Invitacion({ready,loading,joining,enter,notice}){
  return <div className="ln-invite">
    <header><Logo size={38}/><span>Colombia · Piloto</span></header>
    <main>
      <section>
        <strong>Primera orientación jurídica gratuita</strong>
        <h1>Tener la razón<br/>no basta. <em>Hay que<br/>saber defenderla.</em></h1>
        <p>Conversa con <b>Lina</b>, la asistente de IA de Defiéndete. Cuéntale qué pasó con tus palabras. Te ayudará a ordenar los hechos y a entender qué puedes hacer.</p>
        {loading ? <p>Verificando acceso…</p> : ready ?
          <button disabled={joining} onClick={enter}>{joining?'Entrando…':'Empezar mi consulta'} <ArrowRight size={19}/></button> :
          <p>Abre el enlace completo que recibiste para iniciar una sesión.</p>}
        {notice && <p role="alert">{notice}</p>}
        <small><ShieldCheck size={17}/> Usa un caso ficticio y evita datos personales.</small>
      </section>
      <Balanza/>
    </main>
    <footer>
      <details><summary>¿Cómo termina la consulta?</summary>Cuando quieras, pulsa «Ver mis próximos pasos». Puedes revisar qué falta confirmar, qué documentos reunir y qué hacer primero. Si aparece un servicio opcional, puedes indicar tu interés sin contratar ni pagar. La orientación puede contener errores y no sustituye a un abogado.</details>
      <details><summary>¿Quién puede ver lo que escribo?</summary>Cada invitado recibe una sesión separada. Los mensajes pasan por Cloudflare y se procesan en el equipo del organizador, que podría verlos. El historial es temporal y solo podrás retomarlo en esta pestaña mientras dure la prueba. El organizador ve recuentos de cierres y valoraciones. El piloto funciona por texto, sin Gmail ni archivos.</details>
    </footer>
  </div>
}
