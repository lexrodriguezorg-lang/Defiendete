// Recepción de alimentos. Solo depende de los turnos de esta conversación.
const plain = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim()
export function esAlimentos(text) {
  const s = plain(text)
  return /alimenta(?:ri|ic|ci)[ao]|inasist.{0,12}alimen|cuota (de |por |para )?alimen|manutencion|pension aliment|(?:no (?:me )?(?:pasa|da|consigna)|no aporta).{0,24}(?:hij|cuota)|(?:papa|madre|padre).{0,20}no (?:me )?(?:paga|responde|aporta|pasa)|(?:deman|denunc|juzgado|fiscal|concili|embarg|proceso|citaci|cuota|deuda|hij|cobr|pago|fijar|debo|tema|caso|problema|reclamo).{0,60}\balim[ie]?[en]n?t[oa]s?\b|^alimentos\b|cuota (?:de |para )?(?:mi |mis )?hij|(?:fiscalia|juzgado).{0,24}inasistencia|(?:cuota|pension) aliment|me demandaron por alim/.test(s)
}

const unknown = /^(?:no (?:lo )?se|no (?:lo )?recuerdo|no estoy segur[oa]|pendiente|no tengo el dato|no lo indica|por confirmar|no (?:lo )?tengo a (?:la )?mano|no entiendo|omitir)(?:[.!?]|$)/
const date = /hoy|ayer|manana|lunes|martes|miercoles|jueves|viernes|sabado|domingo|\d{1,2}[./-]\d{1,2}|\d{1,2} (?:de )?(?:ene|feb|mar|abr|may|jun|jul|ago|sep|oct|nov|dic)|en \d+ dias/
const months = 'enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre'
const period = new RegExp('(?:desde |entre |deben? |adeuda |reclaman? |cobran? )(?:'+months+')|(?:'+months+') (?:de [0-9]{4} )?(?:a|hasta|y) (?:'+months+')|[0-9]+ (?:meses|cuotas)')
const amount = /\d{1,3}(?:[., ]\d{3})+|\d{5,}|\d+(?:[.,]\d+)? (?:mil|millon)|\$\s*\d/
const event = /audiencia|interrogatorio|diligencia|entrevista|imputacion|version libre|declaracion|formulacion|conciliacion (?:el|para)|plazo|vence|termino|comparecer|presentarme/
const titles = {
  confirmacion:'Confirmación del aviso', relato:'Relato inicial', rol:'Tu participación', aviso:'Origen del aviso', tipo:'Objeto de la actuación',
  calidad:'Calidad en la citación', acto:'Diligencia', agenda:'Fecha o plazo señalado', recibido:'Recepción del aviso',
  vinculo:'Persona beneficiaria', base:'Cómo se fijó la cuota', monto:'Valor y ajustes de la cuota',
  periodo:'Periodos reclamados', deuda:'Valor reclamado', aportes:'Aportes realizados', pruebas:'Soportes de pago',
  diferencia:'Aportes en discusión', motivo:'Circunstancias del incumplimiento', cambios:'Cambio de circunstancias', recursos:'Ingresos y capacidad de aporte',
  gastos:'Gastos de la persona beneficiaria', objetivo:'Resultado buscado', extra:'Información adicional',
}
export function entrevista(rows) {
  const texts = rows.map(x => plain(x.content))
  const all = texts.join('\n')
  const answers = Object.fromEntries(rows.map((x,i) => [x.key, texts[i]]))
  const has = k => Object.hasOwn(answers,k)
  const pending = rows.filter((x,i)=> unknown.test(texts[i])).map(x=>titles[x.key])
  const stated = rows.map(x=>[titles[x.key],x.content])
  const defendant = /me (?:han |estan |van a |quieren |acaban de )?(?:demand|denunci|embarg|cobr|acus|investig)|(?:demanda|denuncia|proceso) (?:en mi contra|contra mi)|soy (?:el |la )?(?:demandad|denunciad|obligad)|indiciad|imputad|me atras[eé]|no (?:he )?podido pagar|yo (?:pago|debo)|me (?:llego|notificaron).{0,55}(?:mandamiento|demanda|ejecutivo)|quiero (?:bajar|reducir|disminuir)|me toca pagar/.test(all)
  const claimant = /quiero (?:que me pague|cobrar|demandar|denunciar|reclamar)|no me (?:paga|da|pasa|consigna)|(?:papa|padre|madre|mama) .{0,15}no (?:paga|aporta|responde|pasa)|soy (?:la |el )?demandante|(?:puse|presente) (?:una |la )?(?:denuncia|demanda)|me deben|yo reclamo/.test(all)
  const pay = answers.rol && !unknown.test(answers.rol) ? /me (?:reclaman|cobran|demand|denunc)|(?:yo |debo )?pagar|^pago|obligad|demandad|indiciad|^a mi/.test(answers.rol) : defendant
  const penal = /fiscalia|fiscal |inasistencia|investigacion penal|indiciad|interrogatorio|imputacion|noticia criminal|proceso penal/.test(all.replace(/no (?:fue |es |era |hay )(?:la )?fiscalia/g,''))
  const collect = /ejecutiv[oa]|mandamiento|embargo|cobro|me cobran|liquidacion|cuotas atrasadas|exigen el pago/.test(all)
  const review = /revis(?:ar|ion) (?:de )?(?:mi |la )?cuota|modific|rebaj|reduci|reduccion|disminu|bajar|baje|aument|exonera/.test(all)
  const fix = /fijacion|fijar|primera vez|nunca (?:se )?(?:fijo|acordo)|no hay (?:una )?(?:cuota|acuerdo)|sin cuota/.test(all)
  const authority = /juzgado|tribunal|fiscalia|fiscal |comisaria|defensoria|icbf|bienestar familiar|procuraduria|centro de conciliacion|policia/.test(all)
  const noNotice = /no (?:me )?(?:ha |han |he )?(?:lleg|recib|notific|citad)|sin (?:notificacion|citacion)|solo (?:me )?(?:dij|cont|avis)|de palabra|no tengo (?:nada|ningun aviso|citacion)|(?:mi ex|madre|papa|mama|ella|el padre).{0,10}me (?:conto|dijo|aviso|escribio)/.test(all)
  const notice = !noNotice && (authority || /me (?:llego|citaron|notificaron)|recibi|citacion|notificacion|mandamiento/.test(all))
  const overdue = penal || collect || /incumpl|deuda|(?:debo|debe) \d|atras|no (?:me )?(?:paga|pasa|consigna)|mora|adeud/.test(all)
  const routes = [penal && 'Posible inasistencia alimentaria',collect && 'Cobro de cuotas',fix && 'Fijación de cuota',review && 'Revisión de cuota'].filter(Boolean)
  const focus = routes.join(' · ') || 'Alimentos · trámite por confirmar'
  const docs = [...new Set([
    (pay || notice || penal) && 'Aviso completo con encabezado, anexos y constancia de cuándo llegó.',
    !fix && 'Acta, acuerdo o decisión que indique el valor, los ajustes y las fechas de pago, si existe.',
    collect && 'Mandamiento de pago y liquidación, si los recibiste.',
    (overdue || pay) && 'Relación por mes de lo exigido y lo aportado, con recibos, transferencias y mensajes que permitan identificarlos.',
    (review || fix || (pay && overdue)) && 'Soportes de ingresos, cambios laborales y gastos del periodo correspondiente.',
    (review || fix || claimant) && 'Relación de necesidades y comprobantes de gastos de la persona beneficiaria.',
  ].filter(Boolean))]
  const list = []
  const ask = (key,question,choices=[],known=false) => {
    if (!has(key) && !known) list.push({key,question,choices})
  }
  if (noNotice && pay) pending.push('Confirmar si hay notificación formal')
  const detail = !authority && !noNotice && !/mandamiento|interrogatorio|imputacion/.test(all)
  if (!defendant && !claimant || defendant && claimant)
    ask('rol','¿Te están reclamando el pago de alimentos o eres tú quien busca que le paguen?', ['Me reclaman el pago','Yo reclamo el pago'])
  if (detail && (pay || penal || notice || collect) && !(review && !notice && !penal && !collect))
    ask('aviso', '¿Quién te avisó y qué dice el encabezado del documento? Si no has recibido nada por escrito, cuéntame cómo te enteraste.', ['Juzgado de familia','Fiscalía','ICBF','No he recibido nada'])
  if (has('aviso') && !noNotice && detail && !unknown.test(answers.aviso) && !/fiscalia|citacion|demanda|denuncia|cobro|ejecutivo/.test(answers.aviso))
    ask('confirmacion','¿Tienes un documento de alguna entidad o te enteraste por una persona?', ['Solo me avisaron de palabra','Juzgado','Fiscalía','ICBF'])
  if (notice && (penal || event.test(all) || collect))
    ask('agenda', '¿Qué fecha de diligencia o plazo aparece en el aviso? Si figura un término en días, cópialo tal como está.', ['No indica fecha'], texts.some(t=>date.test(t) && event.test(t) && !/^(?:ayer |hoy )?(?:me llego|recibi) (?:ayer |hoy )?(?:una |la )?citacion (?:a|para) (?:una )?(?:audiencia|interrogatorio)$/.test(t)))
  if (penal && notice) {
    ask('acto','¿Para qué te cita la Fiscalía? Copia el nombre de la diligencia sin incluir nombres ni radicados.', ['Interrogatorio','Entrevista','Audiencia','No tengo citación'], event.test(all) || /no tengo citacion/.test(all))
    ask('calidad','¿En qué calidad te citan? Busca esa palabra junto a tu nombre en la comunicación.', ['Indiciado','Testigo','Denunciante','No lo indica'], /indiciad|testigo|denunciante|imputad|investigado|victima|no tengo citacion/.test(all))
  }
  if (!penal && !collect && !review && !fix && !noNotice && (notice || pay || has('aviso')))
    ask('tipo','¿Qué pide el documento sobre la cuota? Puedes copiar solo la frase que explica lo que solicitan.', ['Fijación de cuota','Cobro de cuotas','Revisión de cuota','No tengo el dato'])
  if (notice) {
    if (!penal && !collect && !event.test(all)) ask('agenda','¿El aviso señala una audiencia o un plazo para responder? Indica la fecha o copia el término.', ['No indica fecha'])
    ask('recibido','¿Cuándo y por qué medio recibiste la comunicación? Esta fecha se registra aparte de la diligencia.', [],texts.some(t=>/recibi|me llego|me notificaron|me entregaron/.test(t) && date.test(t) && /correo|personalmente|fisic|whatsapp|mensaje/.test(t) && !event.test(t)))
  }
  ask('vinculo', '¿Para quién se solicitan los alimentos? Basta con el parentesco y la edad aproximada, sin nombres.', [], /hij[oa]s?|menor de edad|conyuge|pareja adulta|niet[oa]|mi (?:mama|papa|madre|padre)/.test(all))
  const fixed = /acta|sentencia|acuerdo escrito|conciliamos|convenio|quedo (?:en|fijad)|se fijo|cuota fijada|fijaron|cuota de \d/.test(all)
  const none = /no hay (?:una )?(?:cuota|acta|acuerdo)|nunca (?:se )?(?:fijo|acordo)|sin cuota|no se ha fijado|primera vez/.test(all)
  ask('base', '¿Ya se había fijado una cuota? Dime si fue mediante acta, decisión judicial o acuerdo verbal y de cuándo es.', ['Acta de conciliación','Decisión judicial','Acuerdo verbal','No hay cuota fijada'], fixed || none)
  if (!none && (fixed || review || has('base') && !unknown.test(answers.base)))
    ask('monto','¿Qué valor se pactó, con qué frecuencia y qué dice el acuerdo sobre aumentos o gastos adicionales?',[],texts.some(t=>amount.test(t)&&/cuota|mensual|al mes|se fijo|acta|pactamos/.test(t) && !/deuda|me cobran/.test(t)))
  if (overdue || pay && !fix && !review) {
    ask('periodo', pay ? '¿Qué meses dicen que quedaron sin pagar, total o parcialmente?' : '¿Desde qué mes hay pagos faltantes o incompletos?', [],period.test(all))
    ask('deuda',pay ? '¿Qué total te reclaman y cómo lo calcularon? Lo dejaré como cifra reclamada, sin darla por aceptada.' : '¿Qué saldo estimas que falta y cómo lo calculaste?',[],texts.some(t=>amount.test(t)&&/deuda|cobran|debo|adeuda|reclaman|debe |saldo/.test(t)))
  }
  if (overdue || !fix) {
    ask('aportes',pay ? '¿Qué aportaste en esos meses? Separa transferencias, efectivo y pagos directos de gastos, con sus fechas si las tienes.' : '¿Qué aportes recibiste y en qué meses? Incluye pagos parciales y gastos cubiertos directamente.',[],/he pagado|pague|consigne|transferi |aporte \d|no (?:hubo pagos|pague|he pagado|recibi pagos)|me pago \d/.test(all))
    if (!/no (?:hubo pagos|pague|he pagado|recibi pagos)|^ninguno$|^nada$/m.test(all))
      ask('pruebas','¿Qué soportes tienes para relacionar cada aporte con un mes y con quien lo recibió?', ['Comprobantes bancarios','Recibos y mensajes','No tengo soportes'], /comprobante|extracto|recibo[s]? de pago|tengo soportes|voucher/.test(all))
  }
  if (pay && overdue && /no (?:me )?(?:cuentan|contaron|reconocen|incluyeron)|pago[s]? (?:directos?|en especie)|(?:pague|pago) (?:el |la )?(?:colegio|arriendo|matricula)/.test(all))
    ask('diferencia','¿Qué pago concreto quedó por fuera de la cuenta? Indica el mes, el valor y si tienes algún mensaje sobre cómo se iba a reconocer.')
  if (pay && overdue) ask('motivo','¿Qué explica la diferencia entre lo que te reclaman y lo que pudiste aportar? Si hubo cambios en tus ingresos, ubícalos en el tiempo.',[],/desemple|perdi (?:mi |el )?trabajo|me quede sin trabajo|no (?:me )?(?:contaron|reconocen)|sin ingresos/.test(all))
  if (review) ask('cambios','¿Qué cambió desde que se fijó la cuota y a partir de qué fecha?',[],has('motivo')&&!unknown.test(answers.motivo))
  if (review || fix || pay && overdue) ask('recursos','¿Con qué ingresos contabas en ese periodo y qué documento podría acreditarlos?',[],/ingresos (?:de|eran)|gano \d|ganaba \d|certificado laboral|sin ingresos/.test(all))
  if (review || fix) ask('gastos','¿Cuáles son los gastos mensuales de la persona beneficiaria y cómo se reparten actualmente?')
  ask('objetivo',pay ? '¿Qué quieres aclarar primero con estos datos? Por ejemplo, los pagos que no te reconocieron, una citación o un cambio en la cuota.' : '¿Qué necesitas resolver primero con los datos y soportes que reuniste?',[],/quiero (?:aclarar|demostrar|cobrar|probar|responder|revisar|reducir|bajar|fijar|solicitar|pedir|que |defender|preparar)/.test(all))
  const next = list[0]
  const prefix = rows.length===1 && pay && !review ? 'Entiendo que te reclaman alimentos. ' : unknown.test(texts.at(-1)) ? 'Lo dejo pendiente. ' :
    rows.at(-1).key==='aviso' && noNotice ? 'Por ahora solo tenemos un aviso informal. Dejo pendiente confirmar el trámite. ' :
    rows.at(-1).key==='aviso' && penal && collect ? 'Separaré la citación y el cobro de cuotas. Empecemos por la citación. ' :
    rows.at(-1).key==='aviso' && penal && authority ? 'Mencionas la Fiscalía. Revisemos primero la citación. ' :
    rows.at(-1).key==='aviso' && collect ? 'Revisemos el cobro sin dar por cierto el saldo. ' : ''
  const caution = noNotice && pay ? 'Falta confirmar si existe una actuación formal.' : notice && (event.test(all)||has('agenda')) ? 'Revisa de inmediato las fechas del aviso original. Aquí no se calculan vencimientos.' : ''
  return {next,focus,stated,docs,caution,pending:[...new Set([...pending,...list.map(q=>titles[q.key])])],
    message: next ? prefix+next.question : 'Ya puedes revisar tu ficha de alimentos. Distingue lo que relataste de los datos pendientes. Puedes corregir respuestas o añadir detalles.'}
}
