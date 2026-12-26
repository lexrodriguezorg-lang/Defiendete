import { useState } from 'react'
import { ArrowRight, FileText } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ConsultationLink } from '../components/SiteLayout'

const steps = [
  {
    title: 'Cuenta qué pasó',
    body: 'Empieza con tus palabras. Si tienes una fecha o un mensaje a la mano, incluye el fragmento que te preocupa y lo que quieres resolver.',
    label: 'Tu consulta',
    example: <blockquote>“Devolví unos audífonos. La tienda dice que ya hizo el reembolso, pero no veo la plata en mi cuenta. ¿Qué les pido?”</blockquote>,
  },
  {
    title: 'Revisa la orientación',
    body: 'La primera atención usa IA. Cuando termines, entra a tu cuenta para leer la propuesta y contrastarla con los documentos que tienes.',
    label: 'Lo que falta aclarar',
    example: <dl>
      <dt>Lo que dice la tienda</dt><dd>Ya tramitó el reembolso.</dd>
      <dt>Lo que falta comprobar</dt><dd>La fecha, el importe y el medio de pago al que se destinó la devolución.</dd>
    </dl>,
  },
  {
    title: 'Organiza el expediente',
    body: 'Guarda los soportes, corrige lo que haga falta y registra las tareas pendientes. La conversación queda disponible para retomarla después.',
    label: 'Tu expediente',
    example: <dl>
      <dt>Próximo paso</dt><dd>Pedir a la tienda el comprobante de la devolución y la referencia del pago.</dd>
      <dt>Soportes para reunir</dt><dd>Factura de compra, constancia de devolución y respuesta del comercio.</dd>
    </dl>,
  },
]

export default function DeQueSeTrata() {
  const [active, setActive] = useState(0)
  return <main className="df-width df-guide">
    <div className="df-intro">
      <div><p className="df-kicker">Cómo funciona</p>
        <h1>De la primera duda <br/>a <em>tu expediente.</em></h1>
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
        <span className="df-sample-title"><FileText size={18} aria-hidden="true"/> Ejemplo · Reembolso de una compra</span>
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
      <p>La orientación inicial es gratuita y puede contener errores. Si necesitas una revisión profesional, consulta su alcance y costo por separado.</p>
      <Link to="/precios">Ver servicios <ArrowRight size={17} aria-hidden="true"/></Link>
    </div>
  </main>
}
