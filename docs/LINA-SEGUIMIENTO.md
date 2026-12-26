# Seguimiento · 25 de diciembre de 2026

Se compararon las copias de la carpeta Defiéndete con la base ea32a70. El ZIP Windows buscaba por texto y título. La rama de referencia filtraba por intención y truncaba SYSTEM a 3000 caracteres. El código experimental 0.5 delegaba operaciones al modelo. La recepción 0.7 usaba reglas para saludos y ofertas y tenía otro alias de modelo. Esto no demuestra que se hayan cambiado los pesos instalados en Windows.

En la rama 03 la llamada activa pasa por agents/investigacion.py. Se preservan los archivos de recuperación originales en la biblioteca. No se modificaron main, la rama de referencia ni el Modelfile. La versión de /health es 03 para evitar que el arranque confunda un servidor 02 con esta rama.

## Pendiente de aceptación

Comparar la presentación directa e integrada y revisar las decisiones, fuentes, memoria y tiempos del piloto ficticio. Si aparece una atribución falsa, rastrear primero el SYSTEM instalado, los turnos y los resultados seleccionados. No añadir disparadores de conversación. Antes de integrar en otra rama se requiere contrastar resultados reales en el PC.

## Corrección 04 tras la prueba local

El piloto 03 completó 15 de 17 intervenciones con diez alertas. El modelo fue Gemma 3 de 3,9B, SYSTEM de 5329 caracteres. La integración filtró diagnósticos hacia el mensaje del ciudadano, repitió herramientas y confundió normativa con documentos. No se modificaron pesos ni Modelfile. Se aislaron decisiones y respuesta, se limitó el menú según datos reales y se revisaron memoria y origen de fuentes. La siguiente evaluación corresponde a Alex conversando directamente desde Nueva consulta. El inicio normal no ejecuta el piloto.

## Activación 05 · Gmail de solo lectura

1. Usar un proyecto propio de Defiéndete en Google Cloud. Habilitar Gmail API. En Google Auth Platform configurar el consentimiento, el público de prueba y el usuario autorizado. Mantener el proyecto de escritorio en pruebas. Seleccionar solo gmail.readonly. Crear un cliente de aplicación de escritorio y descargar el JSON. No subirlo al repositorio ni enviarlo por chat.
2. Cerrar el servidor anterior e iniciar INICIAR.cmd sin argumentos. Abrir el sitio en 127.0.0.1, iniciar sesión como ciudadano y abrir Gmail. Seleccionar el JSON local una vez y pulsar Conectar con Google. Elegir la cuenta, revisar la autorización y volver a Nueva consulta.
3. Activar la casilla para este turno y pedir la revisión de un expediente por radicado. Verificar las referencias frente a los originales. Si se agota la sesión, conectar de nuevo. Usar Desconectar para descartar el acceso local. Para revocar el consentimiento visitar https://myaccount.google.com/connections.

Guía de Google https://developers.google.com/workspace/gmail/api/quickstart/python

## 06 · 25 de diciembre de 2026

Se conserva el historial guardado. Al cambiar de protocolo, las respuestas de investigación de 04 y 05 dejan de usarse como ejemplos y se recuperan declaraciones dentro del presupuesto disponible. Se retiró del chat el aviso repetido de selección del historial. El indicador interno se mantiene. Actualización por INICIAR.cmd en la misma rama. Pendiente vinculación OAuth local y validación por Dirección.

## Integración 07 · Incidente del piloto

La interfaz comunicó seis mensajes localizados, un fallo de lectura y solo encabezado como fuente. La respuesta atribuyó intenciones sin respaldo. El aviso anterior no identifica el fallo exacto. Se restringió la elección a referencias disponibles y se permite elegir otro mensaje tras un error. Se distinguieron errores de conexión, permisos, respuesta HTTP y formatos. No se cambió el Modelfile ni se añadieron reglas de intención por palabras.

## Integración 08 · Bloqueo de salida

La captura 07 confirma el bloqueo de una salida, sin mostrar el fragmento, la cuenta ni las acciones ejecutadas. Se separa el estado de Gmail del permiso puntual. Las respuestas antiguas con solo encabezados quedan plegadas y fuera del contexto de respuestas. Se mantienen las declaraciones y los datos originales. Si dos generaciones con extractos no superan la validación se muestran las fuentes sin interpretación.

## Integración 09

En el ejemplo comunicado por Dirección faltaba un estado de lectura y había una fuente sin desplegar. El botón conectado por sí solo no permite reconstruir el permiso del turno anterior. Se evita prometer una búsqueda no realizada y se ofrece una acción explícita para iniciarla. Se mantiene Gemma sin cambios.

## Integración 10

La captura de la 09 mostró que un saludo arrastró el caso anterior y una petición posterior quedó retenida. No se conoce la frase que activó el filtro. La nueva decisión de alcance añade una llamada local en turnos ordinarios. Se conservan las declaraciones y las conversaciones guardadas. Las respuestas anteriores al protocolo 10 no se usan como ejemplos de investigación.

## 26 de diciembre de 2026 · Integración 11

Se retiró el consumo del permiso en cada mensaje y la obligación de empezar por una búsqueda cuando hay permiso. Se conserva la decisión aislada de alcance para conversación social. La conexión regresa a la consulta de origen. Sin cambios de modelo o Modelfile.

## 26 de diciembre de 2026 · Piloto 12

Se pospone el incidente de Gmail de la 11. Prioridad de producto en completar la primera atención y observar si existe interés por un apoyo adicional. Propuesta de piloto local por turnos. La valoración mide claridad percibida y el botón de costo mide interés declarado. No prueban exactitud, intención de pago ni ventas. Sin envío externo, derivación ni cobro. Quedan pendientes revisión jurídica de las salidas, selección de bibliografía, tarifas aprobadas y cualquier despliegue para usuarios externos.

## 26 de diciembre de 2026 · 13

Producción conserva el asistente anterior. El piloto se sirve desde Windows con otro enlace y el mismo proyecto React. No se modifica main, Gemma ni el Modelfile. Con el arranque personal cerrado, ejecutar en PowerShell

```powershell
cmd.exe /d /c "set LINA_PILOTO=1&&D:\Descargas\Lina-Recuperacion-03\INICIAR.cmd"
```

Compartir en privado la línea completa que aparece debajo de ENLACE PARA COMPARTIR, incluido #invitar. Cualquier persona que tenga la invitación puede ocupar un cupo. Mantener la consola abierta y el PC despierto. Ctrl+C termina la prueba. El enlace y las claves cambian al reiniciar. INICIAR.cmd sin esa variable conserva el modo personal.

## 14 · 26 de diciembre

Usar INICIAR.cmd sin variable de piloto para el expediente propio. En la cuenta personal, abrir Mis casos e Incorporar expediente para añadir la ficha privada. Nunca incorporarla al piloto por invitación. La versión 14 reutiliza la portada de Defiéndete y reserva el panel de gestión para la cuenta. No se cambió el dominio. Al reiniciar el piloto con el comando del apartado 13 se genera otra invitación. Compartirla completa. La sesión anterior del piloto no es recuperable al cerrarlo.

## 15 · Recuperar consultas guardadas

En modo personal iniciar con INICIAR.cmd, usar la cuenta que conserva el historial y retomar el hilo. Para un cierre anterior se ofrece Organizar expediente con Lina. En una consulta sin cierre se puede seguir hablando o pulsar Ver mis próximos pasos. Ninguna migración en lote ni cruce con otros chats. El sistema no puede recuperar conversaciones temporales de un piloto ya apagado.

## 16 · Incidente de sustitución de caso

El usuario recibió un ejemplo de otro asunto con instrucciones de redacción y ofrecimientos sin autorización. El formato observado no es el del cierre de la versión 15. No se dispone de la traza del turno original para determinar qué decisión se tomó ni la versión que lo produjo. Se añadieron decisión inicial, contraste y motivo de rechazo al diagnóstico local sin texto del ciudadano. Sin cambios de modelo ni de Modelfile.

## 17 · Consulta 3M
Se detectó además una pestaña de panel anterior que cambió al recargar. Chat de escritorio acotado, imagen original del sitio en lugar del SVG aproximado. Se registran categorías de rechazo sin añadir contenido al registro técnico. Validación pendiente en Gemma local. Criterio de aceptación funcional: diálogo continuo, correcciones y roles preservados, hechos separados de expectativas, sin arrendamiento inventado, estrategia en la cuenta correcta y solo costos autorizados.
