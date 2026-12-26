# Lina 03 · Decisión y evidencia

La referencia es integracion/lina-local-02 en ea32a703daf33c1f835448f5ec3326e417beb11e. La rama de trabajo es ingenieria/lina-recuperacion-03.

React envía el mensaje, la revisión, el identificador de actuación y el texto aportado. FastAPI obtiene el ciudadano de la sesión, valida su actuación y abre hasta 60 turnos cifrados de esa pareja. El navegador no elige operaciones, historial ni modelo.

1. FastAPI lee el SYSTEM completo de lina con /api/show, comprueba familia gemma3 y rechaza modelos remotos o sin instrucciones. No escribe en Ollama. Conserva las instrucciones locales y añade límites de atención y seguridad. El texto final de la integración puede diferir del chat directo.
2. La misma Lina decide entre responder y usar una herramienta. El esquema JSON se limita a la decisión interna. El título automático y las reglas de rag.intent para clasificar consultas quedan fuera del recorrido del chat.
3. El ejecutor valida argumentos, no acepta rutas del ciudadano y limita la investigación a cuatro acciones. Después de cada operación, Lina recibe el estado y hasta 350 caracteres por candidato. Puede reformular o seleccionar hasta cuatro referencias. Un error de formato deja el turno sin referencias y queda registrado. No se dispara una consulta de respaldo.
4. Lina genera texto natural progresivo usando solo las referencias seleccionadas del turno. Los controles de salida bloquean algunas atribuciones y referencias imposibles. No verifican la interpretación del derecho. El historial contiene respuestas anteriores que pueden ser erróneas.
5. Un turno completado conserva las operaciones, consultas, resultados y selección en el payload cifrado. La API de historial omite research. Los errores de generación no confirman la transacción. El registro operativo conserva métricas y estados.

## Límites

Se mantienen 8192 tokens de contexto y hasta 2048 de respuesta. La decisión tiene hasta 220 tokens. Se respeta la temperatura del modelo. El presupuesto de caracteres es aproximado y no garantiza que Ollama retenga cada token. Se reduce primero el historial y se rechaza una entrada excesiva. La cronología usa declaraciones fechadas, no convierte una respuesta del modelo en una declaración. Las fechas de registro no indican cuándo ocurrieron los hechos.

La base de trabajo predeterminada sigue en LOCALAPPDATA/Defiendete/Lina02 para conservar expedientes. La validación usa una base temporal. Las dos versiones no deben servir simultáneamente en 8010.
