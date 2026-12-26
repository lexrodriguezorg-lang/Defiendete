import {oferta} from './oferta'
import { Plus } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ConsultationLink } from '../components/SiteLayout'

const groups = [
  ['Primera consulta', [
    ['¿Necesito una cuenta para empezar?', 'Puedes empezar sin registrarte. Descarga tu ficha antes de recargar o cerrar la pestaña si quieres conservar lo que escribiste.'],
    ['¿Qué puedo consultar?', 'Puedes contar lo que te preocupa sobre una deuda, un contrato, una compra o un asunto laboral o familiar en Colombia. Empieza por el hecho más reciente y explica qué esperas resolver.'],
    ['¿Quién responde?', 'La orientación inicial usa inteligencia artificial y puede contener errores. Comprueba los datos con tus documentos. Si el servicio no está disponible, puedes organizar tu relato y descargar la ficha mientras esperas.'],
    ['¿Qué hago si tengo una fecha cercana?', 'Menciona la fecha, la entidad y el texto de la comunicación. Confirma cualquier plazo con la autoridad o un profesional. La plataforma no presenta escritos ni asiste a audiencias por ti.'],
  ]],
  ['Tu ficha de consulta', [
    ['¿Puedo empezar sin documentos?', 'Sí. Puedes describir lo que recuerdas y señalar qué datos están pendientes. En tu ficha puedes marcar los documentos que ya tienes y añadir los que te faltan.'],
    ['¿Dónde se guarda el borrador?', 'El borrador permanece en esta pestaña hasta que la recargues o la cierres. Usa Descargar ficha para guardar una copia en tu dispositivo.'],
    ['¿Cómo corrijo un dato?', 'Edita el texto de tu consulta antes de descargar la ficha. Si ya enviaste el mensaje, indica en el siguiente qué dato cambió.'],
    ['¿Qué puede ver un abogado?', 'Tú decides qué documentos entregarle. Descargar la ficha no la envía a un abogado.'],
  ]],
  ['Costos', [
    ['¿Cuánto cuesta la consulta?', oferta],
    ['¿Cómo sé cuánto voy a pagar?', <>La cotización detalla el valor y lo que recibirás. Tú decides si contratas el servicio. <Link to="/precios">Ver servicios y entregables</Link>.</>],
  ]],
]

export default function PreguntasFrecuentes() {
  return <main className="df-width df-guide">
    <div className="df-intro">
      <div><p className="df-kicker">Centro de ayuda</p>
        <h1>Preguntas <em>frecuentes.</em></h1>
      </div>
      <div><p>Guía para consultar, organizar tus documentos y decidir qué apoyo necesitas.</p></div>
    </div>
    {groups.map(([title, items]) => <section className="df-questions" key={title}>
      <h2>{title}</h2>
      <div>{items.map(([question, answer]) =>
        <details key={question}>
          <summary>{question}<Plus size={20} aria-hidden="true"/></summary>
          <p>{answer}</p>
        </details>)}
      </div>
    </section>)}
    <div className="df-after"><p>¿Tienes una duda sobre tu caso?</p><ConsultationLink/></div>
  </main>
}
