import { ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

const steps = [
  ['La primera conversación', 'El cliente prepara su relato y define qué quiere resolver. Antes de proponer una estrategia, puedes contrastar lo que cuenta con los documentos que aporta.'],
  ['La información que recibes', 'El cliente decide qué información compartir contigo. La ficha incluye su versión de los hechos, las fechas por verificar y los soportes que tiene a mano.'],
  ['Tu propuesta profesional', 'Delimita las decisiones que requieren tu intervención. Acuerda con el cliente qué vas a revisar o preparar, los honorarios y la fecha de entrega.'],
]

export default function Abogados() {
  const { user } = useAuth()
  const lawyer = user?.role === 'abogado'
  return <main className="df-width df-guide">
    <div className="df-intro">
      <div><p className="df-kicker">Para abogados</p>
        <h1>Tu criterio, <em>en cada <br/>expediente.</em></h1>
      </div>
      <div><p>Defiéndete ayuda al cliente a ordenar su historia. Tú evalúas el caso, defines las opciones y acuerdas el alcance de la defensa.</p>
        <Link className="df-cta" to={lawyer ? '/dashboard/abogado' : user ? user.guest ? '/caso' : '/dashboard' : '/login?role=lawyer'}>
          {lawyer ? 'Abrir panel profesional' : user ? user.guest ? 'Retomar consulta' : 'Ir a mi espacio' : 'Ingresar como abogado'}
          <ArrowUpRight size={19} aria-hidden="true"/>
        </Link>
      </div>
    </div>
    <section className="df-law">
      <h2>Cómo funciona el modelo</h2>
      <ol>{steps.map(([title, body], i) => <li key={title}>
        <span className="df-index">0{i + 1}</span><div><h3>{title}</h3><p>{body}</p></div>
      </li>)}</ol>
    </section>
    <div className="df-after">
      <p>{user && !lawyer ? 'Estás en una sesión de ciudadano. Para ingresar como abogado, primero debes salir de esta sesión.' : 'La orientación inicial es gratuita. El cliente decide si contrata la intervención de un abogado.'}</p>
      {!user && <Link to="/registro?role=lawyer">Crear cuenta profesional <ArrowUpRight size={17} aria-hidden="true"/></Link>}
    </div>
  </main>
}
