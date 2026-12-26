import re,json,hashlib,sys
from pathlib import Path
from datetime import datetime,timezone
RULES=[('notificacion',r'NOTIFICACI[ÓO]N PERSONAL'),('mandamiento',r'Librar mandamiento de pago'),('demanda',r'Asunto:\s*Demanda de ejecuci[óo]n judicial'),('carta_instrucciones',r'CARTA DE INSTRUCCIONES'),('plan_amortizacion',r'PLAN DE PAGOS CREDITO'),('registro_firmas',r'HOJA DE FIRMANTES|Detalle de la evidencia digital'),('poder',r'otorgo poder especial'),('subsanacion',r'Asunto:\s*Subsanaci[óo]n')]
AMOUNT=r'\$\s*([\d]+(?:[.’\',]\d{3})+)'
FIELDS={'capital_vencido':r'por concepto de cuotas de\s+capital vencidas y no pagadas','intereses_plazo':r'por concepto de cuotas de\s+intereses de plazo vencidos y no pagados','capital_acelerado':r'por concepto de capital\s+acelerado'}
def extract(records):
    pages=[]; facts=[]; declarations=[]
    for r in records:
        if r['kind']!='documento_aportado': declarations.append(r); continue
        try: data=json.loads(r['content'])
        except ValueError: data=None
        if not isinstance(data,list) or not all(isinstance(p,dict) and 'text' in p for p in data): data=[{'page':None,'text':r['content']}]
        for p in data:
            t=p['text']; flat=' '.join(t.split()); ref={'documento':r['id'],'pagina':p['page']}
            types=[name for name,pat in RULES if re.search(pat,flat,re.I)]
            pages.append({**ref,'tipos':types,'texto':t,'sin_texto':not bool(flat)})
            for name,pat in FIELDS.items():
                for m in re.finditer(AMOUNT+r'(?:,oo|,00)?\s+MDA\.\s*LEGAL,?\s+'+pat,flat,re.I):
                    facts.append({**ref,'campo':name,'valor':int(re.sub(r'\D','',m[1])),'cita':m[0],'estado':'extraido_no_autenticado'})
            for m in re.finditer(r'(?:RADICADO(?: DEL PROCESO)?|REF\.)\s*:\s*((?:\d\s*){23})(?!\d)',flat,re.I):
                facts.append({**ref,'campo':'radicado','valor':re.sub(r'\D','',m[1]),'cita':m[0],'estado':'extraido_no_autenticado'})
    return {'version':'0.2','fecha':datetime.now(timezone.utc).isoformat(),'paginas':pages,'declaraciones':declarations,'hallazgos':facts}
def totals(report):
    groups={}
    for f in report['hallazgos']:
        if f['campo'] in FIELDS: groups.setdefault(f['documento'],{}).setdefault(f['campo'],set()).add(f['valor'])
    return {doc:sum(next(iter(v)) for v in fields.values()) for doc,fields in groups.items() if set(fields)==set(FIELDS) and all(len(v)==1 for v in fields.values())}
