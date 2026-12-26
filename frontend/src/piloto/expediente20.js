// El expediente principal conserva la información editada por su titular.
// Las consultas adicionales se muestran por separado, sin fundir sus borradores.
export function getCases(rows){
  return rows.filter(x=>x.kind!=='chat'&&x.kind!=='linked')
}
export function getCase(rows,selected){
  const chosen=rows.find(x=>x.id===selected)
  const list=getCases(rows)
  return list.find(x=>x.id===(chosen?.case_id||selected))||list[0]
}
export const closed=a=>['completada','respuesta'].includes(a.status)
export const unfinished=s=>s?.length>=298&&!/[.!?…]$/.test(s.trim())
export const dateOrder=(a,b)=>(a.deadline||'z').localeCompare(b.deadline||'z')
export function dayText(day,year=true){
  return day?new Date(day+'T12:00:00').toLocaleDateString('es-CO',{day:'numeric',month:'short',...(year?{year:'numeric'}:{})}):''
}
export function today(){
  const t=new Date()
  return [t.getFullYear(),String(t.getMonth()+1).padStart(2,'0'),String(t.getDate()).padStart(2,'0')].join('-')
}
const months='enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre'.split(' ')
export function candidates(turns,events){
  const known=new Set(events.map(e=>e.day))
  const items=[]
  for(const turn of turns){
    if(!turn.text||turn.route_requested)continue
    for(const sentence of turn.text.split(/(?<=[.!?])\s+|\n+/)){
      for(const match of sentence.matchAll(/\b(\d{1,2}) de ([a-z]+) de (\d{4})\b/gi)){
        const month=months.indexOf(match[2].toLowerCase())+1
        if(!month)continue
        const day=match[3]+'-'+String(month).padStart(2,'0')+'-'+match[1].padStart(2,'0')
        const d=new Date(day+'T12:00:00Z')
        if(isNaN(d)||d.toISOString().slice(0,10)!==day||known.has(day))continue
        known.add(day)
        items.push({day,text:sentence.length<=500?sentence:'',source:'Relato en la consulta · Fecha por verificar'})
      }
    }
  }
  return items.sort((a,b)=>a.day.localeCompare(b.day))
}
