// En historiales antiguos no se guardaba la etiqueta social.
// Reconocer solo expresiones completas. «Hola, me demandaron» sí aporta un hecho.
export const closureRequest='Con lo que ya te conté, ¿qué puedo hacer ahora y qué falta confirmar?'
const normalize=text=>(text||'').normalize('NFD').toLowerCase()
  .replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim()
const introductions=[
  /^(?:hola+|buen(?:os)? dias?|buenas(?: tardes| noches)?|saludos|que tal|hey|gracias|muchas gracias|como estas|como te va|como vas)\b/,
  /^(?:quien eres(?: tu)?|como te llamas|a que te dedicas|que haces|que sabes hacer|que puedes hacer(?: por mi)?|como funciona(?:s| esto| defiendete)?)\b/,
  /^(?:(?:como|en que|de que forma) (?:me puedes|puedes) ayudar(?:me)?|(?:como|en que) me ayudas|me puedes ayudar|puedes ayudarme)(?: hoy| con algo)?\b/
]
export function socialTurn(turn){
  if(turn.social===true)return true
  if(turn.document)return false
  let rest=normalize(turn.text)
  if(!rest||rest.length>200)return false
  while(rest){
    const part=introductions.find(pattern=>pattern.test(rest))
    if(!part)return false
    rest=rest.replace(part,'').trim().replace(/^(?:lina|asistente|defiendete)\b/,'').trim()
    rest=rest.replace(/^y /,'')
  }
  return true
}

export function hasStory(turn){
  return !turn.route_requested && turn.text!==closureRequest && !!(turn.text?.trim()||turn.document) && !socialTurn(turn)
}

export function newerInput(turns, index){
  return index>=0 && turns.slice(index+1).some(t=>hasStory(t)||t.route)
}

export function nextPrompt(turns){
  let last=null
  for(const turn of turns){
    if(!last?hasStory(turn):!socialTurn(turn))last=turn
  }
  if(!last||(!last.excluded&&last.route&&last.organized))return ''
  if(last.withheld)return 'Organizar con lo que ya conté'
  if(last.excluded)return 'Reconstruir desde mi relato'
  return last.route?'Organizar expediente':'Ver mis próximos pasos'
}
