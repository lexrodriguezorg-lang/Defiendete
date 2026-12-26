import {chatUrl as api, local, available} from './disponibilidad'
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ArrowUp, ArrowLeft, Copy, Download, FileText, Paperclip, RotateCw, X } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import Logo from '../components/ui/Logo'
import { readDraft, clearDraft } from './draft'
import './Caso.css'

// Solo memoria de la pestaña. La URL y el historial nunca reciben el relato.
let session
const blank = (owner, id, text = '') => ({owner,id,text,goal:'',messages:[],checked:[],extra:'',sheet:false})
const dates = /\b(?:\d{4}-\d{1,2}-\d{1,2}|\d{1,2}[./-]\d{1,2}[./-]\d{2,4}|(?:[0-3]?\d\s+(?:de\s+)?)?(?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)(?:\s+(?:del?\s+)?\d{4})?)\b/giu
function mentions(source){
  return Array.from(source.matchAll(dates),m=>{
    const left = source.slice(0,m.index).split(/[\n.!?]/).pop().trimStart()
    const right = source.slice(m.index+m[0].length).split(/[\n.!?]/)[0].trimEnd()
    return [left.length>70?'…'+left.slice(-70):left,m[0],right.length>85?right.slice(0,85)+'…':right]
  })
}
function suggestions(source){
  const docs = [
    [/juzgado|audiencia|citaci[oó]n|demanda|notificaci[oó]n/i,'Citación o notificación completa con sus anexos y la fecha de recepción'],
    [/deuda|pagar[eé]|cuota|pr[eé]stamo|cr[eé]dito|cobro/i,'Acuerdo firmado, estado de cuenta y comprobantes de pago'],
    [/trabajo|empleador|laboral|despi|salario|n[oó]mina/i,'Contrato de trabajo, desprendibles de nómina y comunicaciones del empleador'],
    [/m[eé]dic|\beps\b|salud|cita\b|cirug[ií]a/i,'Orden médica y respuesta de la entidad de salud'],
    [/compra|factura|garant[ií]a|producto|devoluci[oó]n/i,'Comprobante de compra y solicitudes al vendedor'],
    [/alquiler|arrend|arriendo/i,'Contrato de arrendamiento y recibos de pago'],
  ].filter(([pattern])=>pattern.test(source)).map(([,doc])=>doc)
  return [...docs,'Mensajes o correos completos que permitan verificar las fechas','Solicitudes previas, números de radicado y respuestas recibidas']
}
async function post(path,options,signal){
  const r = await fetch(path,{...local,method:'POST',...options,signal})
  if(!r.ok || !r.headers.get('content-type')?.includes('application/json')) throw Error(String(r.status))
  return r.json()
}

export default function Caso(){
  const {user}=useAuth()
  const owner=user?.email || null
  const id=useLocation().state?.draftId
  const initial=useRef(Boolean(id && readDraft(id) && id!==session?.id && (!session || session.owner===owner)))
  const [form,set]=useState(()=>{
    const draft=readDraft(id)
    if(session?.owner===owner && (!draft || id===session.id))return session
    return blank(owner,id,draft)
  })
  const {messages,text,goal,extra,checked,sheet}=form
  const [online,connection]=useState(null)
  const [status,notify]=useState('')
  const [file,attach]=useState(null)
  const [busy,sending]=useState(false)
  const [retry,check]=useState(0)
  const picker=useRef(null), panel=useRef(null), input=useRef(null), request=useRef(null)
  const update=patch=>{set(old=>({...old,...patch}));notify('')}
  useEffect(()=>{session=form},[form])
  useEffect(()=>{
    if(online===null || !initial.current)return
    initial.current=false
    const original=readDraft(id)
    clearDraft()
    if(online && text.trim()===original.trim())send()
  },[online])
  useEffect(()=>()=>{
    request.current?.abort()
  },[])
  useEffect(()=>{
    let active=true
    connection(null)
    available().then(yes=>{if(active)connection(yes)})
    return ()=>{active=false}
  },[retry])
  useEffect(()=>{if(sheet)panel.current?.focus()},[sheet])
  useEffect(()=>{if(messages.length)input.current?.scrollIntoView({block:'center'})},[messages])
  const story=[...messages.filter(m=>m.role==='user'&&!m.document).map(m=>m.content),text.trim()].filter(Boolean).join('\n\n')
  const refs=mentions(story)
  const docs=suggestions(story)
  const note=['Defiéndete · Ficha personal','Mi relato',story,'Qué quiero resolver',goal.trim()||'Pendiente de definir',
    'Fechas mencionadas por verificar',refs.map(parts=>parts[1]+' — '+parts.join('')).join('\n')||'Sin fechas identificadas',
    'Documentos sugeridos para revisar, si aplican',docs.map(d=>(checked.includes(d)?'[x] ':'[ ] ')+d).join('\n'),extra.trim(),
    'Borrador personal. Las fechas se copiaron del relato y no indican plazos legales.'].filter(Boolean).join('\n\n')
  function download(value,name){
    const url=URL.createObjectURL(new Blob([value],{type:'text/plain;charset=utf-8'}))
    const a=document.createElement('a')
    a.href=url;a.download=name+'.txt';a.click()
    setTimeout(()=>URL.revokeObjectURL(url),30000)
  }
  async function copy(value){
    try{await navigator.clipboard.writeText(value);notify('Texto copiado.')}
    catch{notify('No se pudo copiar. Puedes descargar el texto.')}
  }
  async function send(){
    if(!online||busy||(!text.trim()&&!file))return
    sending(true);notify('')
    const ctrl=new AbortController()
    request.current=ctrl
    const timer=setTimeout(()=>ctrl.abort(),60000)
    try{
      const next=[...messages]
      if(file){
        const body=new FormData()
        body.append('file',file)
        const result=await post('/api/cases/upload-document',{body},ctrl.signal)
        if(!result.success || typeof result.summary!=='string'||!result.summary.trim())throw Error('document')
        next.push({role:'user',document:file.name,content:'[Documento adjunto: '+file.name+']\n'+result.summary})
      }
      if(text.trim())next.push({role:'user',content:text.trim()})
      const data=await post(api,{headers:{'Content-Type':'application/json'},body:JSON.stringify({
        messages:next.map(({role,content})=>({role,content}))
      })},ctrl.signal)
      const answer=data.info_completa?data.mensaje_usuario:data.siguiente_pregunta
      if(typeof answer!=='string'||!answer.trim())throw Error('answer')
      update({messages:[...next,{role:'assistant',content:answer}],text:'',sheet:false})
      clearDraft();attach(null)
    }catch(e){
      if(e.message==='document')notify('No se pudo leer el documento. Prueba con otro archivo o quítalo para enviar solo tu mensaje.')
      else if(e.message==='429')notify('Se alcanzó el límite de consultas. Intenta de nuevo más tarde.')
      else {connection(false);notify('No se recibió una respuesta válida. Conservamos tu texto en el editor.')}
    }finally{clearTimeout(timer);sending(false)}
  }
  return <div className="public-chat">
    <header><Link aria-label="Defiéndete, inicio" to="/"><Logo size={36}/></Link>
      <b>Orientación inicial</b><Link to="/"><ArrowLeft/>Volver al inicio</Link></header>
    <main>
      {!messages.length?<div className="pc-intro">
        <span>Orientación inicial gratuita</span>
        <h1>{text.trim()?'Tu consulta':'¿Qué pasó?'}</h1>
        <p>Cuenta los hechos con tus palabras. Evita incluir números de identificación, direcciones o datos bancarios.</p>
      </div>:<section aria-label="Conversación" className="pc-turns">{messages.map((m,i)=>
        <p key={i} className={'pc-'+m.role}>{m.document?'Adjunto · '+m.document:m.content}</p>)}</section>}
      <div className="pc-editor">
        <textarea aria-label="Tu relato" placeholder="Escribe aquí lo que estás viviendo…" value={text} disabled={busy} ref={input}
          onChange={e=>{initial.current=false;update({text:e.target.value})}} onKeyDown={e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)&&online){e.preventDefault();send()}}}/>
        {file&&<button className="pc-file" disabled={busy} onClick={()=>attach(null)}>{file.name}<X/></button>}
        <div className="pc-tools">
          {online&&<><input hidden type="file" ref={picker} accept=".pdf,.jpg,.jpeg,.png" onChange={e=>{
            const chosen=e.target.files[0];e.target.value=''
            if(!chosen)return
            if(chosen.size>5*1024*1024||!/[.](pdf|jpg|jpeg|png)$/i.test(chosen.name)){notify('Elige un PDF, JPG o PNG de hasta 5 MB.');return}
            attach(chosen);notify('')
          }}/><button disabled={busy} onClick={()=>picker.current.click()} aria-label="Adjuntar documento" title="Adjuntar documento"><Paperclip/></button></>}
          <button disabled={!story} onClick={()=>copy(story)}><Copy/>Copiar</button>
          <button disabled={!story} onClick={()=>download(story,'Mi-relato')}><Download/>Descargar</button>
          {online&&<button className="pc-send" disabled={busy||(!text.trim()&&!file)} onClick={send}>{busy?'Enviando…':'Enviar'}<ArrowUp/></button>}
        </div>
      </div>
      <div role="status" className="pc-status">{status}</div>
      <div className="pc-state" aria-live="polite">
        {online===null?<p>Comprobando la conexión…</p>:online?
          <p>La orientación usa IA y puede contener errores. Verifica la información con tus documentos.</p>:
          <><p><strong>La orientación en línea no está disponible.</strong> Puedes organizar tu relato aquí y descargar una ficha en tu dispositivo.</p>
          <button onClick={()=>{notify('');check(n=>n+1)}}><RotateCw/>Volver a intentar</button></>}
      </div>
      {!sheet&&<button className="pc-primary" disabled={!story} onClick={()=>update({sheet:true})}><FileText/>Preparar mi ficha</button>}
      {sheet&&<section className="pc-sheet" tabIndex={-1} ref={panel} aria-label="Ficha de consulta">
        <h2>Mi ficha de consulta</h2>
        <p>Esta ficha usa únicamente lo que escribiste. Los cambios se hacen en tu navegador.</p>
        <label>¿Qué quieres resolver?<textarea value={goal} onChange={e=>update({goal:e.target.value})}
          placeholder="Escribe qué resultado esperas o qué necesitas aclarar."/></label>
        <h3>Fechas que mencionaste</h3>
        {refs.length?<><p>Comprueba cada fecha en el documento original. Aquí no se calculan plazos.</p>
          {refs.map(([before,date,after],i)=><blockquote key={i}>{before}<mark>{date}</mark>{after}</blockquote>)}</>:
          <p>Aún no identificamos fechas. Puedes añadirlas a tu relato.</p>}
        <h3>Documentos por reunir</h3>
        <p>Marca los que ya tengas entre los que correspondan a tu situación.</p>
        {docs.map(d=><label className="pc-check" key={d}><input type="checkbox" checked={checked.includes(d)}
          onChange={e=>update({checked:e.target.checked?[...checked,d]:checked.filter(v=>v!==d)})}/>{d}</label>)}
        <label>Otros documentos o notas<textarea value={extra} onChange={e=>update({extra:e.target.value})}/></label>
        <button className="pc-primary" disabled={!story} onClick={()=>download(note,'Ficha-de-consulta')}><Download/>Descargar ficha</button>
        <button disabled={!story} onClick={()=>copy(note)}><Copy/>Copiar ficha</button>
        <p role="status">{status}</p>
      </section>}
      <small>El borrador se pierde al recargar o cerrar esta pestaña.</small>
    </main>
  </div>
}
