import {useState} from 'react'
import {Link} from 'react-router-dom'
import {ArrowRight, ArrowLeft, ArrowUpRight, FileText} from 'lucide-react'

const steps=[
  {title:'Los hechos y sus soportes',body:'Ordenamos lo que pasó, quién intervino y qué documentos respaldan tu versión. Separamos los hechos de lo que todavía falta confirmar.',
    label:'Lo que cuentas', sample:<><blockquote>“Firmé como deudor solidario. Me llegó una citación, pero no sé qué pasó en la audiencia.”</blockquote><p>Para entender el cobro, reúne el documento que firmaste y la citación completa, incluidos sus anexos.</p></>},
  {title:'La orientación inicial es gratis',body:'Con ayuda de IA, identificas qué revisar primero, qué fechas importan y qué información necesitas para dar el siguiente paso.',
    label:'Tu primer paso',sample:<><h3>¿Qué pasó después de la citación?</h3><p>La citación anuncia una audiencia. Por sí sola no indica si se celebró ni qué se decidió.</p><p>Busca el número del proceso en la citación. Con ese dato puedes pedir al juzgado la última actuación y, si existe, el acta.</p></>},
  {title:'Tú decides cómo seguir',body:'Se cotizan la estrategia detallada y los documentos según el caso. Conoces el alcance y el precio antes de contratar.',
    label:'Lo que se cotizaría',sample:<><h3>¿Qué opciones tienes frente al cobro?</h3><p>Revisar el documento firmado, comparar el saldo con los pagos y evaluar las alternativas según el estado del proceso.</p><p className="method-file"><FileText size={19}/>Un posible entregable sería una propuesta de acuerdo de pago, si procede.</p></>}
]
export default function Metodo(){
  const [active,set]=useState(0)
  const step=steps[active]
  return <section id="metodo" className="method23 paper23" aria-labelledby="method-title">
    <div className="inner23">
      <div className="tag22"><span/>Cómo funciona</div>
      <h2 id="method-title">Detrás de cada orientación<br/><em>hay un análisis de tu caso.</em></h2>
      <p className="lead23">Puedes empezar con una pregunta, un correo o la carta que acabas de recibir. Cuéntanos qué te preocupa y qué quieres resolver, aunque todavía no sepas cómo llamarlo en términos legales.</p>
      <div className="walk23">
        <div className="steps23" aria-label="Pasos de la consulta" role="group">
          {steps.map((s,i)=><button key={s.title} onClick={()=>{
            set(i)
            if(matchMedia('(max-width:800px),(max-aspect-ratio:4/5)').matches)
              requestAnimationFrame(()=>document.getElementById('ejemplo-deuda')?.scrollIntoView({block:'center'}))
          }} aria-pressed={active===i} aria-controls="ejemplo-deuda">
            <span>0{i+1}</span><span><strong>{s.title}</strong>{s.body}</span><ArrowRight size={18} aria-hidden="true"/>
          </button>)}
        </div>
        <div id="ejemplo-deuda" className="study23">
          <div className="study-header"><span>Ejemplo · Cobro de una deuda</span><span>0{active+1} / 03</span></div>
          <div className="study-body" aria-live="polite" aria-atomic="true"><div key={active}><span>{step.label}</span>{step.sample}</div></div>
          <div className="study-control">
            <button aria-label="Paso anterior del ejemplo" disabled={!active} onClick={()=>set(active-1)}><ArrowLeft size={18}/></button>
            <button onClick={()=>set((active+1)%steps.length)}>{['Ver la orientación','Ver qué se cotiza','Volver al inicio'][active]} <ArrowRight size={18}/></button>
          </div>
        </div>
      </div>
      <blockquote className="quote23">“Tener la razón y no saber defenderla es, <em>exactamente,</em> lo mismo que no tenerla.”</blockquote>
    </div>
  </section>
}
export function Profesionales(){
  return <section className="pros23 paper23" aria-labelledby="pro-title">
    <div className="inner23">
      <div className="tag22"><span/>Para abogados</div>
      <h2 id="pro-title">Multiplica tu capacidad, <em>no tu jornada.</em></h2>
      <p className="lead23">Cuando el cliente llega con los hechos en orden, puedes dedicar la primera conversación a lo que requiere tu criterio. ¿Qué se puede probar? ¿Qué falta? ¿Qué defensa conviene?</p>
      <ul>
        <li><strong>El relato del cliente</strong> con las fechas, las partes y lo que espera resolver.</li>
        <li><strong>Los documentos disponibles</strong> y las preguntas que siguen abiertas.</li>
        <li><strong>Un punto de partida</strong> para definir la estrategia, los escritos y el alcance de tu trabajo.</li>
      </ul>
      <Link className="df-cta" to="/abogados">Conoce el modelo para abogados <ArrowUpRight size={19}/></Link>
    </div>
  </section>
}
