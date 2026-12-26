import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowRight, ArrowUpRight, Check, ChevronLeft, ChevronRight,
  CircleHelp, FileText, FolderOpen, LockKeyhole, MessageCircle
} from 'lucide-react'
import { activeDraftId, clearDraft, readDraft, startDraft } from './draft'
import logoSrc from '../assets/logo.png'
import './Landing.css'

// Casos editoriales ficticios. No son respuestas del modelo ni expedientes reales.
const examples = [
  {
    title: 'Un cobro inesperado',
    subject: 'Fondo de empleados',
    story: 'Recibí una carta de cobro de un fondo de empleados. Por teléfono me dijeron que hay una demanda y una denuncia. ¿Cómo verifico si existen y si tienen relación?',
    facts: ['Me llegó una carta de cobro del fondo.', 'En una llamada mencionaron dos procesos.'],
    files: ['Carta de cobro del fondo.', 'Comprobantes de los últimos pagos.'],
    gaps: ['¿Existe un proceso ejecutivo? ¿En qué juzgado?', '¿Hay una denuncia? ¿Qué la relacionaría con el cobro?']
  },
  {
    title: 'Una puerta cerrada',
    subject: 'Vivienda en arriendo',
    story: 'Vivo en arriendo. Al volver a casa encontré otra cerradura y no pude entrar. Mis cosas siguen adentro. ¿Cómo puedo aclarar lo que pasó?',
    facts: ['Al volver, mi llave ya no abría la puerta.', 'Mis pertenencias siguen en el apartamento.'],
    files: ['Copia del contrato de arriendo.', 'Fotos de la cerradura y mensajes al propietario.'],
    gaps: ['¿Quién cambió la cerradura y cuándo?', '¿Qué comunicaciones hubo antes del cambio?']
  },
  {
    title: 'El último turno',
    subject: 'Trabajo',
    story: 'Mi jefe me dijo que no volviera al trabajo. Me falta el pago de la última semana y no he recibido una carta. ¿Qué información necesito reunir?',
    facts: ['Mi jefe me dijo que no volviera al trabajo.', 'Estoy pendiente del pago de la última semana.'],
    files: ['Registro de los turnos trabajados.', 'Desprendibles de pago de los últimos meses.'],
    gaps: ['¿Qué motivo dio el empleador?', '¿Qué días se trabajaron y cuáles figuran pagados?']
  }
]

const views = [
  { key: 'facts', title: 'Hechos', heading: 'Lo que cuenta la persona', icon: MessageCircle },
  { key: 'files', title: 'Soportes', heading: 'Documentos que podría aportar', icon: FileText },
  { key: 'gaps', title: 'Pendientes', heading: 'Preguntas por resolver', icon: CircleHelp }
]

function ExampleFile({ tryExample }) {
  const [index, setIndex] = useState(0)
  const [view, setView] = useState(views[0])
  const example = examples[index]
  const move = (by) => {
    setIndex(i => (i + by + examples.length) % examples.length)
    setView(views[0])
  }

  return (
    <section className="df-showcase" aria-label="Explorar expedientes ficticios">
      <svg className="df-engraving" aria-hidden="true" viewBox="0 0 600 600">
        {Array.from({ length: 38 }, (_, i) =>
          <ellipse key={i} cx="300" cy="300" rx={292 + i * 1.4} ry={192 + i * 2}
                   transform={'rotate(' + (-55 + i * 3) + ' 300 300)'} />)}
      </svg>
      <div className="df-folder">
        <div className="df-tab"><FolderOpen size={16} aria-hidden="true"/> Caso ficticio</div>
        <div className="df-sheet">
          <span aria-hidden="true" className="df-clip"/>
          <div aria-live="polite" aria-atomic="true">
            <p className="df-paper-meta">Expediente 0{index + 1} · {example.subject}</p>
            <h2>{example.title}</h2>
          </div>
          <div className="df-switch" role="group" aria-label="Secciones del expediente">
            {views.map(v =>
              <button key={v.key} onClick={() => setView(v)} aria-pressed={v.key === view.key}
                      aria-controls="df-detail">{v.title}</button>)}
          </div>
          <div id="df-detail" aria-live="polite" aria-atomic="true">
            <div className="df-details" key={index + view.key}>
              <h3><view.icon size={17} aria-hidden="true"/>{view.heading}</h3>
              <ul>{example[view.key].map(s => <li key={s}>{s}</li>)}</ul>
            </div>
          </div>
          <button className="df-use" onClick={() => tryExample(example.story)}>
            Usar este ejemplo <ArrowUpRight size={17} aria-hidden="true"/>
          </button>
        </div>
      </div>
      <div className="df-browse">
        <button aria-label="Caso anterior" onClick={() => move(-1)}><ChevronLeft size={19}/></button>
        <span>Ejemplo {index + 1} de {examples.length}</span>
        <button aria-label="Caso siguiente" onClick={() => move(1)}><ChevronRight size={19}/></button>
      </div>
    </section>
  )
}

export default function Landing() {
  const [draft, setDraft] = useState(() => {
    const id = activeDraftId()
    return id ? readDraft(id) : ''
  })
  const textarea = useRef(null)
  const navigate = useNavigate()
  const tryExample = (story) => {
    if (draft.trim() && !examples.some(x => x.story === draft) &&
        !window.confirm('¿Reemplazar tu borrador por el ejemplo ficticio?')) return
    setDraft(story)
    textarea.current.focus({ preventScroll: true })
    textarea.current.scrollIntoView({ block: 'center' })
  }
  const proceed = (e) => {
    e.preventDefault()
    const text = draft.trim()
    if (!text) {
      textarea.current.focus()
      return
    }
    navigate('/caso', { state: { draftId: startDraft(text) } })
  }
  return (
    <div className="df-home">
      <main>
        <div className="w df-hero">
          <section aria-labelledby="df-title" className="df-welcome">
            <p className="df-overline">Orientación jurídica · Colombia</p>
            <h1 id="df-title">Tu caso empieza<br/><em>con tu historia.</em></h1>
            <p className="df-lead">
              Cuéntale a Lina qué pasó. Te ayudará a ordenar los hechos, revisar tus documentos y entender qué falta por aclarar.
            </p>
            <form className="df-compose" onSubmit={proceed}>
              <label htmlFor="df-story">¿Qué te preocupa hoy?</label>
              <textarea
                ref={textarea} id="df-story" value={draft} maxLength={4500} rows="3"
                placeholder="Puedes empezar por el mensaje que recibiste o por algo que te sucedió…"
                aria-describedby="df-guidance" required onChange={e => {
                  const value = e.target.value
                  setDraft(value)
                  if (value) startDraft(value)
                  else clearDraft(activeDraftId())
                }}
                onKeyDown={e => {
                  if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault()
                    e.currentTarget.form.requestSubmit()
                  }
                }}
              />
              <div className="df-actions">
                <span><LockKeyhole size={15} aria-hidden="true"/> Piloto · Solo datos ficticios</span>
                <button type="submit">Continuar con Lina <ArrowRight size={18} aria-hidden="true"/></button>
              </div>
            </form>
            <p id="df-guidance">Podrás revisar tu mensaje antes de enviarlo. Se requiere iniciar sesión.</p>
          </section>
          <ExampleFile tryExample={tryExample}/>
        </div>
        <section className="df-guide" id="como-funciona" aria-labelledby="df-guide-title">
          <div className="w">
            <div>
              <p className="df-overline">Cómo funciona</p>
              <h2 id="df-guide-title">Un lugar para<br/><em>retomar tu caso.</em></h2>
              <Link to="/dashboard">Ir a mi expediente <ArrowRight size={16} aria-hidden="true"/></Link>
            </div>
            <ol>
              <li><MessageCircle aria-hidden="true"/><div><h3>Empieza con tus palabras</h3>
                <p>Escribe lo que recuerdas. Si te falta una fecha o solo tienes una duda, puedes empezar por ahí.</p></div></li>
              <li><FileText aria-hidden="true"/><div><h3>Revisa los documentos</h3>
                <p>En el chat puedes adjuntar un PDF con texto o un archivo TXT. Revisa el extracto antes de enviarlo a Lina.</p></div></li>
              <li><Check aria-hidden="true"/><div><h3>Separa cada actuación</h3>
                <p>En tu expediente puedes anotar las fuentes y los pendientes de cada asunto, y volver a su conversación.</p></div></li>
            </ol>
          </div>
        </section>
      </main>
      <footer>
        <div className="w">
          <img src={logoSrc} alt="Defiéndete"/>
          <p>Lina es una asistente de IA. Su orientación es preliminar y requiere revisión.</p>
          <Link to="/abogados">Para abogados <ArrowUpRight size={15} aria-hidden="true"/></Link>
        </div>
      </footer>
    </div>
  )
}
