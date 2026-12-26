import {oferta} from './oferta'
import { useState } from 'react'
import { ArrowRight, FileText } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ConsultationLink } from '../components/SiteLayout'

const steps = [
  {
    title: 'Cuenta qué pasó',
    body: 'Empieza con tus palabras. Si tienes una fecha o un mensaje a la mano, incluye el fragmento que te preocupa y lo que quieres resolver.',
    label: 'Tu consulta',
    example: <blockquote>“Firmé como deudor solidario. Me llegó una citación, pero no sé qué pasó en la audiencia.”</blockquote>,
  },
  {
    title: 'Revisa la orientación',
    body: 'La primera orientación usa IA. Compara la respuesta con tus documentos y comprueba que los nombres, las fechas y los valores sean correctos.',
    label: 'Lo que falta aclarar',
    example: <dl>
      <dt>Lo que dice la citación</dt><dd>Anuncia una audiencia.</dd>
      <dt>Lo que falta comprobar</dt><dd>Si se celebró la audiencia y si el juzgado tomó alguna decisión.</dd>
    </dl>,
  },
  {
    title: 'Prepara tu ficha',
    body: 'En tu ficha puedes precisar qué necesitas resolver, verificar las fechas y marcar los documentos que ya tienes. Descárgala para conservar una copia.',
    label: 'Tu ficha de consulta',
    example: <dl>
      <dt>Próximo paso</dt><dd>Confirmar el número del proceso y solicitar al juzgado la última actuación.</dd>
      <dt>Soportes para reunir</dt><dd>Citación completa, documento firmado y comprobantes de los pagos realizados.</dd>
    </dl>,
  },
]

export default function DeQueSeTrata() {
  const [active, setActive] = useState(0)
  return <main className="df-width df-guide">
    <div className="df-intro">
      <div><p className="df-kicker">Cómo funciona</p>
        <h1>Primero, tu historia.<br/> <em>Después, una ruta.</em></h1>
      </div>
      <div><p>Si tienes un mensaje, una carta o una pregunta, ya tienes por dónde empezar.</p>
        <ConsultationLink>Consultar gratis</ConsultationLink>
      </div>
    </div>
    <section className="df-tutorial" aria-label="Recorrido por un caso de ejemplo">
      <div className="df-steps">
        {steps.map(({ title, body }, i) => <button key={title} type="button"
          aria-controls="df-example" aria-pressed={active === i} onClick={() => setActive(i)}>
          <span className="df-index">0{i + 1}</span>
          <span><strong>{title}</strong><span>{body}</span></span>
          <ArrowRight size={21} aria-hidden="true"/>
        </button>)}
      </div>
      <div id="df-example" className="df-sample">
        <span className="df-sample-title"><FileText size={18} aria-hidden="true"/> Ejemplo · Cobro de una deuda</span>
        <div aria-live="polite" aria-atomic="true">
          <p className="df-kicker">{steps[active].label}</p>
          {steps[active].example}
        </div>
        <div className="df-next">
          <span>{active + 1} / {steps.length}</span>
          <button type="button" onClick={() => setActive((active + 1) % steps.length)}>
            {active === steps.length - 1 ? 'Volver al inicio' : 'Siguiente paso'} <ArrowRight size={17} aria-hidden="true"/>
          </button>
        </div>
      </div>
    </section>
    <div className="df-after">
      <p>{oferta}</p>
      <Link to="/precios">Ver servicios <ArrowRight size={17} aria-hidden="true"/></Link>
    </div>
  </main>
}
