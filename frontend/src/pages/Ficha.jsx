import {useEffect,useRef} from 'react'
import {Printer,X} from 'lucide-react'
import {closed,dateOrder,dayText,today,unfinished} from './expediente20'
import Logo from '../components/ui/Logo'

// Documento de trabajo local. No incluye conversaciones, borradores secundarios,
// datos de acceso, ni contenido binario de los soportes.
export default function Ficha({item,events,files,exit}){
  const ref=useRef(null)
  useEffect(()=>{
    const el=ref.current
    el.showModal()
    return ()=>el.close()
  },[])
  const tasks=item.actions.filter(t=>!closed(t)).sort(dateOrder)
  const sources=item.sources.filter(s=>!s.startsWith('Archivo '))
  return <dialog className="w20-document" ref={ref} onCancel={exit} aria-label="Ficha para revisión">
    <header>
      <button className="solid" onClick={()=>window.print()}><Printer/>Imprimir o guardar PDF</button>
      <button onClick={exit} aria-label="Cerrar ficha"><X/></button>
    </header>
    <article>
      <div className="w20-row"><span className="w20-brand"><Logo size={36}/></span><span>Preparada el {dayText(today())}</span></div>
      <small>Ficha para revisión · Uso privado</small>
      <h1>{item.title}</h1>
      <dl>{[['Radicado',item.reference],['Autoridad',item.authority],['Calidad declarada',item.role],['Estado indicado',item.verification]].map(([k,v])=>v?<div key={k}><dt>{k}</dt><dd>{v}</dd></div>:null)}</dl>
      {item.summary&&<><h2>Relato del titular</h2><p>{item.summary}</p></>}
      {events.length>0&&<><h2>Cronología registrada</h2>{[...events].reverse().map((x,i)=><section key={i}><strong>{dayText(x.day)}</strong><p>{x.text}</p><span>Fuente · {x.source}</span></section>)}</>}
      {item.pending.length>0&&<><h2>Por aclarar</h2><ul>{item.pending.map((x,i)=><li key={i}>{x}</li>)}</ul></>}
      {tasks.length>0&&<><h2>Tareas abiertas</h2>{tasks.map(a=><section key={a.id}><strong>{a.actor}{a.deadline?' · '+dayText(a.deadline):''}</strong><p>{a.title}{unfinished(a.title)?' [Texto incompleto]':''}</p>{a.deadline_source&&<span>Fuente del plazo · {a.deadline_source}</span>}</section>)}</>}
      {sources.length>0&&<><h2>Fuentes anotadas</h2><ul>{sources.map((s,i)=><li key={i}>{s}</li>)}</ul></>}
      {files.length>0&&<><h2>Índice de documentos</h2><ul>{files.map(f=><li key={f.id}>{f.name} · {Math.ceil(f.size/1024)} KB</li>)}</ul></>}
      <footer>Información del expediente personal pendiente de verificación. Revisa los datos antes de compartirlos. Las conversaciones y los archivos originales quedan fuera de esta ficha.</footer>
    </article>
  </dialog>
}
