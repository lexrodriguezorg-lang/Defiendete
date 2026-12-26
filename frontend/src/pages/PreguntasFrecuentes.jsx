import { Plus } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ConsultationLink } from '../components/SiteLayout'

const groups = [
  ['Primera consulta', [
    ['¿Necesito una cuenta para empezar?', 'Puedes escribir tu primera consulta sin registrarte. Al terminar, entra a tu cuenta o crea una para guardar la conversación y ver la orientación completa.'],
    ['¿Qué puedo consultar?', 'Puedes contar lo que te preocupa sobre una deuda, un contrato, una compra o un asunto laboral o familiar en Colombia. Empieza por el hecho más reciente y explica qué esperas resolver.'],
    ['¿Quién responde?', 'Una asistente de inteligencia artificial ofrece la primera orientación. Puede cometer errores. Verifica fechas, nombres y conclusiones con tus documentos. Si necesitas una opinión profesional, solicita una revisión con un abogado.'],
    ['¿Qué hago si tengo una fecha cercana?', 'Menciona la fecha, la entidad y el texto de la comunicación. Confirma cualquier plazo con la autoridad o un profesional. La plataforma no presenta escritos ni asiste a audiencias por ti.'],
  ]],
  ['Expediente y acceso', [
    ['¿Puedo empezar sin documentos?', 'Sí. Puedes describir lo que recuerdas y señalar qué datos están pendientes. Cuando tengas los archivos, incorpóralos al expediente desde tu cuenta.'],
    ['¿Dónde encuentro mis conversaciones?', 'Entra a tu espacio y abre Conversaciones. Desde allí puedes retomar el diálogo. En Mis casos encuentras los expedientes con los que estás trabajando.'],
    ['¿Cómo corrijo un dato?', 'Abre el caso, busca la sección de hechos y edita la información del expediente. Si retomas la conversación, aclara también el dato que cambió.'],
    ['¿Qué puede ver un abogado?', 'Para la revisión profesional debes autorizar a un abogado verificado. El permiso da acceso a los expedientes y archivos de tu cuenta. Puedes retirarlo desde el panel. Revisa lo que vas a compartir antes de concederlo.'],
  ]],
  ['Costos', [
    ['¿Cuánto cuesta la consulta?', 'La primera orientación es gratuita. Si se propone un servicio adicional, puedes revisar su alcance sin contratarlo.'],
    ['¿Qué significa que la tarifa esté pendiente?', <>Todavía falta definir el precio de ese servicio. Espera la cotización antes de decidir. <Link to="/precios">Ver servicios y entregables</Link>.</>],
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
