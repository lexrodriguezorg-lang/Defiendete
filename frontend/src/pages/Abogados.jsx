import { ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

const steps = [
  ['Verificación profesional', 'Registra tu cuenta de abogado con tu tarjeta profesional. El equipo de Defiéndete debe verificarla antes de habilitar el acceso a expedientes.'],
  ['Permiso del titular', 'El titular concede acceso a través de tu correo verificado. El permiso abarca sus expedientes y archivos, y puede retirarlo cuando lo decida.'],
  ['Observaciones por caso', 'Contrasta las fechas y los hechos con los documentos. Registra lo que falta aclarar en el expediente correspondiente. Cada observación conserva su autor y su fecha.'],
]

export default function Abogados() {
  const { user } = useAuth()
  const lawyer = user?.role === 'abogado'
  return <main className="df-width df-guide">
    <div className="df-intro">
      <div><p className="df-kicker">Para abogados</p>
        <h1>Tu criterio, <em>en cada <br/>expediente.</em></h1>
      </div>
      <div><p>Consulta los casos que te autoricen, revisa los soportes y deja tus observaciones para el titular.</p>
        <Link className="df-cta" to={lawyer ? '/dashboard/abogado' : user ? user.guest ? '/caso' : '/dashboard' : '/login?role=lawyer'}>
          {lawyer ? 'Abrir panel profesional' : user ? user.guest ? 'Retomar consulta' : 'Ir a mi espacio' : 'Ingresar como abogado'}
          <ArrowUpRight size={19} aria-hidden="true"/>
        </Link>
      </div>
    </div>
    <section className="df-law">
      <h2>Cómo acceder</h2>
      <ol>{steps.map(([title, body], i) => <li key={title}>
        <span className="df-index">0{i + 1}</span><div><h3>{title}</h3><p>{body}</p></div>
      </li>)}</ol>
    </section>
    <div className="df-after">
      <p>{user && !lawyer ? 'Estás en una sesión de ciudadano. Para ingresar como abogado, primero debes salir de esta sesión.' : 'La revisión en el panel deja constancia de tus observaciones. El titular decide qué cambios incorporar.'}</p>
      {!user && <Link to="/registro?role=lawyer">Crear cuenta profesional <ArrowUpRight size={17} aria-hidden="true"/></Link>}
    </div>
  </main>
}
