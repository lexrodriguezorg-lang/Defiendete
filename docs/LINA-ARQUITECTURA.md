# Lina 04 · Conversación y evidencia

La rama ingenieria/lina-recuperacion-03 continúa desde 2532ed82. El nombre de la rama y de la carpeta de instalación se conservan para permitir la actualización automática. La versión del servidor en /health es 04.

1. FastAPI determina el ciudadano y la actuación desde la sesión. La ventana privada incluye hasta 60 turnos cifrados. No se recibe historial, modelo ni permisos del navegador.
2. El mismo modelo local lina decide si responde, pide una aclaración o necesita investigar. Su llamada interna usa instrucciones breves, una lista de operaciones disponibles y las ocho últimas declaraciones. No contiene las respuestas anteriores, el título, errores del servidor ni identidad alternativa. Solo esta fase emplea JSON estructurado y temperatura cero.
3. Las operaciones de documentos solo se ofrecen si hay adjuntos. El ejecutor normaliza argumentos, valida permisos y referencias, descarta duplicados y retira acciones sin parámetros ya ejecutadas. Se permiten tres operaciones como máximo y una última selección. El modelo puede descartar todos los resultados. Una decisión inválida no dispara búsquedas de respaldo.
4. La generación natural recibe íntegro el SYSTEM de lina, límites breves de acceso y evidencia, la conversación y únicamente los pasajes seleccionados, con su procedencia. No recibe los diagnósticos, planes ni el formato de decisión. Se conserva la temperatura del modelo. El backend mantiene num_ctx 8192 y num_predict 2048 para la respuesta. El Modelfile permanece intacto.
5. Las declaraciones más antiguas tienen espacio independiente de las respuestas recientes. Las respuestas anteriores al protocolo 04 guardadas con traza 03 se conservan en el historial visible y se excluyen del contexto generado. El presupuesto en caracteres es aproximado. La memoria persistida no equivale a capacidad ilimitada de contexto.
6. La traza de cada turno completado permanece cifrada. La API de historial la omite. La interfaz recibe referencias y el tipo de fuente. Los controles de salida previos se mantienen para afirmaciones externas y citas inválidas, sin clasificar la intención del usuario.

El arranque habitual sirve React y FastAPI desde 127.0.0.1:8010. Conserva la base existente en LOCALAPPDATA/Defiendete/Lina02. La validación automática es opcional y separada del arranque interactivo.

## Versión 05 · Gmail local

Se mantiene la rama de recuperación y /health indica 05. Solo se solicita https://www.googleapis.com/auth/gmail.readonly mediante cliente de escritorio, PKCE S256, estado de un uso de diez minutos y cookie HttpOnly ligada al navegador. El retorno es http://127.0.0.1:8010/api/gmail/callback. El cliente de escritorio se cifra por usuario con la clave local existente. El token de acceso queda en memoria del servidor, como máximo una hora. No se solicita acceso offline. Se descartan permisos adicionales y no se entregan tokens a React ni a Gemma.

La autorización de Google comprende el buzón. Una casilla desactivada inicialmente concede uso para un mensaje. Cada turno dispone de un conjunto nuevo de identificadores efímeros. Lina puede decidir buscar al principio del turno, elegir encabezados y leer cuerpos y adjuntos. Las llamadas de Gmail emplean GET contra el usuario me. Los correos y adjuntos son datos no confiables. Ninguna instrucción de un mensaje habilita otra búsqueda, envío o enlace remoto. Se conservan los resultados de investigación de los turnos completados en la traza cifrada del ciudadano y la actuación, incluidos encabezados que no se seleccionen como fuentes. Desconectar descarta el token local y no borra el expediente. La revocación completa se gestiona en la cuenta de Google.

El mecanismo de seguridad impide métodos de escritura. No garantiza que el modelo ignore cualquier instrucción incrustada ni que seleccione siempre el documento adecuado. Probar primero en un expediente de prueba.

## Lina 06 · Continuidad

Gemma decide si necesita investigar con las herramientas autorizadas. La decisión recibe hasta doce declaraciones en orden, con hasta 480 caracteres para las tres últimas y 180 para las demás. Los recortes conservan ambos extremos y marcan la omisión. La última respuesta del protocolo 6 aporta contexto para entender contestaciones breves. El modelo recibe metadatos de ejecución y solo los pasajes elegidos. Se conservan los controles de seguridad existentes, sin nuevas listas de palabras ni cambios al Modelfile.

## Integración 07 · Gmail y selección de evidencia

El modelo elige entre acciones con identificadores efímeros del turno. El servidor valida la acción y resuelve los IDs reales. Los encabezados y nombres de archivo sirven para elegir qué abrir. Se excluyen de las referencias de la respuesta. Si hubo búsqueda en Gmail pero no se seleccionó texto de un cuerpo o archivo, el servidor termina el turno con un aviso antes de generar la respuesta. El borrador queda en pantalla. El historial de versiones anteriores conserva las declaraciones dentro del presupuesto y omite las respuestas antiguas de investigación en el contexto.

## Integración 08 · Validación de lectura

El estado de conexión se consulta al iniciar, al recuperar el foco y cada 30 segundos con la pantalla visible e inactiva. El servidor vincula la autorización de cada envío al usuario y a la cuenta solicitada. Si solo hay encabezados, el modelo puede reconsiderar su selección dentro del límite existente. Con texto de Gmail se solicita a Lina una lista de citas y su alcance. Se compara cada cita con el cuerpo o archivo indicado tras normalizar espacios. El control de gestiones se aplica al análisis por separado. Se admite una segunda generación sobre los mismos datos, sin repetir la búsqueda. En chat normal se mantiene el flujo progresivo. En correo se muestran estados de avance y se entrega el texto después de la validación.

## Integración 09 · Solicitud de permiso

Sin autorización, el planificador puede pedir permiso mediante solicitar_gmail. Esta operación no consulta el buzón ni guarda una respuesta. El editor conserva el mensaje. El ciudadano puede autorizar una vez o cancelar. Cuando pide explícitamente revisar Gmail, Lina elige entre formular la búsqueda y pedir un dato para delimitarla. Las operaciones posteriores dependen de los resultados y de su selección. Si no hay búsqueda se informa de ello sin producir un resumen del historial en su lugar.

## Integración 10 · Alcance del turno

En mensajes sin permiso de correo ni documento nuevo, el propio modelo decide sobre el mensaje aislado si basta conversar, si necesita evaluar el contexto o si debe pedir permiso para Gmail. En conversación independiente se usa la personalidad original completa y el mensaje, sin ficha, historial, herramientas ni fuentes. Pedir permiso nunca concede lectura. Los envíos con permiso explícito siguen el ciclo de investigación de correo. No se añadieron listas de palabras.

## Integración 11 · Autonomía de Gmail

Sustituye el permiso por mensaje de las versiones anteriores. La autorización local se vincula a la sesión OAuth del ciudadano, la cuenta y el identificador de consulta. El servidor comprueba la titularidad de la consulta y el permiso antes del turno. Cada petición a Google verifica que sigue vigente la misma autorización. La pausa invalida la autorización incluso si se reactiva después. Cada turno recibe identificadores de correo nuevos. El modelo puede conversar sin herramientas, elegir Gmail u otra fuente, y seleccionar los mensajes y adjuntos. No hay búsqueda automática en todos los turnos.

## Integración 12 · Cierre de primera atención

El planificador puede elegir orientar con referencias o seguir investigando. El ciudadano también puede pedir su ruta. El modelo genera situación, pendientes, acción y soportes. Un identificador validado enlaza el catálogo de servicios con un único entregable opcional. La opción por defecto es ninguno. El alcance propuesto sale del catálogo, sin motor de precios. La valoración y el interés se conservan en el turno cifrado. La ruta no cierra el expediente y admite nuevas aclaraciones. La lectura de Gmail conserva su flujo propio.

El módulo doctrina.py indexa manualmente PDF locales en SQLite FTS5. Identifica por SHA-256, etiqueta cada pasaje por obra, autor, edición y página física, y descarta páginas sin texto. Lina puede elegir la herramienta de doctrina cuando existe el índice. No se modifica el modelo. El corpus es compartido por los usuarios de esta instalación. Nunca incorporar expedientes privados a este índice.

## 13 · Invitación temporal

LINA_PILOTO=1 inicia un proceso que sirve el build React de Defiéndete en /caso y una lista cerrada de rutas de FastAPI. No monta main, no abre el puerto personal 8010 y no reenvía peticiones arbitrarias a Ollama. El servidor reserva su propio puerto de loopback. cloudflared portátil se obtiene del lanzamiento oficial en GitHub y se verifica su SHA-256 antes de ejecutarlo. Se comprueba la página HTTPS desde el equipo antes de imprimir el enlace.

Una invitación compartida en el fragmento de la URL permite crear hasta diez sesiones. El navegador recibe una credencial distinta por ingreso. La identidad se resuelve en el servidor, con almacenamiento temporal separado y claves nuevas. Se admiten 30 envíos por sesión y un turno activo por invitado. La generación se serializa y usa el protocolo NDJSON del chat. El cliente y el servidor excluyen Gmail y adjuntos. Se conserva el acceso al corpus jurídico local. Utilizar únicamente corpus de consulta sin material privado.

## 14 · Consulta antes de la cuenta

La portada reutiliza Landing y pasa el borrador en memoria a Caso. La primera sesión usa una credencial temporal, sin Gmail ni adjuntos. El agente puede decidir que llegó al cierre o el ciudadano puede solicitarlo. El servidor guarda la ruta validada y retiene el contenido del cierre y el servicio en el flujo y en el historial del visitante. Solo tras registro o autenticación se transfiere el hilo al titular autenticado, con un identificador nuevo y sin reemplazar otros casos. La transferencia de historial y actualización del expediente comparten transacción SQLite. La cuenta se crea antes de esa transacción. Si la transferencia falla, reintentar con inicio de sesión.

El piloto guarda las cuentas en la base temporal del túnel. La instancia personal usa su base persistente. No compartir credenciales entre ambos. La visita local caduca en ocho horas o al reiniciar. Los registros locales de visitas sin terminar pueden permanecer cifrados en disco. Hace falta política de purga antes de aceptar datos personales de terceros.

## 15 · Expediente a partir del cierre

El cierre estructurado de Lina incluye una ficha. Se reutiliza la misma generación de Ollama y se omiten respuestas previas del asistente en la síntesis. Se conservan las declaraciones disponibles en orden dentro del presupuesto de contexto, con preferencia por las recientes. El servidor exige coincidencia literal para autoridad, radicado y calidad, y una cita con fecha completa para la cronología. La coincidencia no prueba autenticidad ni identifica por sí sola a la parte. El título, la síntesis y los pendientes siguen siendo propuestas revisables.

La visita guarda la ficha cifrada dentro del cierre hasta autenticar. El traslado solo acepta la ficha guardada en el servidor. Para cuentas ya abiertas se actualiza el caso del hilo en la misma transacción del turno y se versiona. Las ediciones y tareas avanzadas se conservan por comparación con la última propuesta. La primera orientación es gratuita. El importe de un servicio depende exclusivamente del catálogo TARIFAS_COP aprobado por Dirección, inicialmente vacío.

## 16 · Contraste previo al envío

La decisión inicial de Lina puede pedir directamente un cierre estructurado. En respuestas sin citas directas de Gmail, una segunda lectura local de la misma Lina compara el borrador con declaraciones y pasajes, sin las respuestas anteriores. Puede devolver la petición al cierre si se confundió con conversación libre. La ficha requiere una cita literal del relato o documento disponible. La comprobación de formato se aplica al texto final, nunca para clasificar las palabras del ciudadano. Las salidas antiguas sin contraste quedan fuera del contexto de generación, manteniendo los mensajes del ciudadano. Se conserva el registro histórico original.

El servidor envía progreso mientras espera. El texto se entrega por bloques solo tras controles y persistencia. Si la revisión falla se permite una reformulación, sin crear un caso a partir del borrador rechazado. La segunda lectura añade latencia y puede compartir errores del generador.

## 17 · Separación entre diálogo, cierre y revisión
La decisión inicial de Lina o la solicitud explícita de ruta selecciona el cierre. El planificador de herramientas puede orientar sin forzar el registro. El contraste decide únicamente si el contenido tiene respaldo. En el cierre elige por índice una frase del relato, que el servidor extrae y verifica. Esta comprobación no demuestra por sí sola la corrección de toda la estrategia.
