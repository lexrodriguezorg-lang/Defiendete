import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { ConsultationLink } from '../components/SiteLayout'

const services = [
  ['Investigación procesal', 'Identificar la última actuación registrada y los datos que aún faltan.', 'Informe de actuaciones y pendientes.'],
  ['Análisis documental', 'Comparar cartas, contratos o comunicaciones para localizar diferencias.', 'Inventario de documentos y discrepancias.'],
  ['Análisis de pruebas', 'Relacionar cada hecho con el soporte disponible y señalar vacíos.', 'Matriz de pruebas y faltantes.'],
  ['Estrategia jurídica', 'Evaluar opciones, riesgos y prioridades según el estado del caso.', 'Ruta de trabajo con sus fundamentos.'],
  ['Análisis económico', 'Contrastar pagos, saldos y liquidaciones con los comprobantes.', 'Revisión de pagos y obligaciones.'],
  ['Preparación de documentos', 'Definir el escrito que necesitas y su destinatario.', 'Escritos acordados tras la revisión especializada.'],
  ['Seguimiento', 'Precisar qué actuaciones revisar y con qué frecuencia.', 'Actualizaciones y alertas según el alcance acordado.'],
  ['Asistencia profesional', 'Delimitar el trabajo que requiere la intervención de un abogado.', 'Vinculación profesional con cotización independiente.'],
]

export default function Precios() {
  return <main className="df-width df-guide">
    <div className="df-intro">
      <div><p className="df-kicker">Servicios</p>
        <h1>La primera orientación <br/>es <em>gratuita.</em></h1>
      </div>
      <div><p>Cuenta tu situación y revisa la propuesta inicial en tu cuenta. Abrir una consulta no genera ningún cobro.</p>
        <ConsultationLink>Empezar gratis</ConsultationLink>
      </div>
    </div>
    <section className="df-service-head">
      <h2>Apoyo adicional</h2>
      <p>Cada servicio se cotiza por separado. Si la tarifa aparece pendiente, el precio sigue por definir. Indicar interés en el panel no formaliza una contratación.</p>
    </section>
    <table className="df-services" aria-label="Servicios adicionales por cotizar">
      <thead><tr><th scope="col">Servicio</th><th scope="col">Para qué sirve</th><th scope="col">Qué incluye</th></tr></thead>
      <tbody>{services.map(([service, why, what]) => <tr key={service}>
        <th scope="row">{service}</th><td>{why}</td><td>{what}</td>
      </tr>)}</tbody>
    </table>
    <div className="df-after">
      <p>Antes de contratar, confirma qué recibirás, el precio total y el tiempo de entrega.</p>
      <Link to="/preguntas-frecuentes">Preguntas frecuentes <ArrowRight size={17} aria-hidden="true"/></Link>
    </div>
  </main>
}
