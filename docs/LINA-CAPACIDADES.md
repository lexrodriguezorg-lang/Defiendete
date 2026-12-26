# Lina 03 · Recuperación

| Procedencia | Integración y alcance |
| --- | --- |
| Defiendete-Lina-Agente-0.5.zip | Decisiones sucesivas de Lina, herramientas delimitadas, referencias seleccionadas y traza. Se reemplaza el plan obligatorio por una acción por ronda con salida directa. |
| Lina-0.5-memoria.zip y Lina-0.6-cronologia.zip | Separación de declaraciones y respuestas, fecha de registro y orden por actuación. Se reutiliza la tabla cifrada actual. No se importaron automáticamente antiguas bases sin titular comprobado. |
| Lina-0.7-recepcion.zip | Atención progresiva y catálogo S01–S07. Se excluyen el disparador por palabras, el modelo predeterminado lina:qwen7b y la contratación. S08 sigue fuera de la oferta automática. No hay tarifas autorizadas ni persistencia de propuestas contratables. |
| lina_conocimiento.py y lina_conocimiento_v2(1).py | Consulta semántica opcional de índice JSON BGE-M3 de 1024 dimensiones mediante Ollama local. La copia V2 sin sufijo tiene idéntico SHA-256. No se regenera el índice. |
| Defiendete-Central-RC1.zip | Se conserva Central de la integración con números en FTS5, bloqueo por estado y verificación del archivo por SHA-256 al leer un artículo. |
| Defiendete-Fidelidad-0.2.zip | Extracción de radicados y componentes económicos, sin autenticar. El subtotal no prueba saldo. |
| Integración 02 | React y FastAPI, autenticación, cifrado, historial, actualización rápida de Git, arranque Windows, transmisión y métricas. |

## Herramientas

- buscar_norma usa SQLite, índice local o Qdrant según configuración. articulo exige la base biblioteca_juridica.sqlite3 y el árbol de fuentes de Central. Configuración opcional mediante LINA_BIBLIOTECA.
- conocimiento usa LINA_INDICE o D:\InteligenciaArtificial\Conocimiento\lina_indice_v1.json. Solo encuentra jurisprudencia si fue indexada. La similitud no prueba pertinencia, vigencia ni autenticidad.
- inventario, buscar_documento, leer_pagina y cifras trabajan sobre texto privado del turno o de la ventana histórica. Hasta 5 MB, 40 páginas PDF con texto o TXT UTF-8 y 96 000 caracteres por adjunto. Los fragmentos visibles son parciales. La búsqueda documental es léxica. Queda pendiente recuperar el ranking vectorial de adjuntos y el OCR.
- cronologia permite consultar declaraciones de la ventana por número inicial. servicios entrega el catálogo preliminar sin precios.

No hay conexión automática a Fiscalía, Rama Judicial ni servicios de pago. No se han verificado el Modelfile del disco, el tamaño efectivo del corpus, los índices ni la ejecución de BGE-M3 en el equipo.

## Cambios vigentes en 04

Se incorpora leer_documento para que Lina pueda elegir leer el último adjunto sin adivinar su identificador ni su página. En documentos largos devuelve los dos primeros bloques y los dos últimos. La búsqueda y lectura de páginas siguen disponibles para el centro. Los tipos de evidencia distinguen biblioteca, adjunto, inventario, declaración y catálogo. En SQLite la consulta del agente usa frase para expresiones de hasta dos términos y proximidad para consultas extensas. Puede perder coincidencias y no certifica pertinencia jurídica. La elección de investigar no consulta listas de palabras.

## Gmail 05

Una consulta de Gmail por turno autorizado, hasta seis encabezados y seis operaciones totales. Las operaciones buscar_correo, leer_correo y leer_adjunto se ofrecen según permisos y resultados anteriores. Sin acceso por defecto. Mensajes en texto o HTML convertido en texto sin cargar recursos externos. Archivos TXT UTF-8 y PDF con texto de hasta 5 MiB y 40 páginas. Hasta doce candidatos de archivo por turno. Los documentos largos aportan extractos del comienzo y final, hasta 2000 caracteres por elemento. Sin OCR, ZIP, DOCX ni lectura completa garantizada. Las referencias llevan al original en Gmail. La cuenta abierta en Gmail debe coincidir con la conectada. Un resultado vacío no prueba ausencia de actuaciones.

## Lina 06 · Atención

Se pide responder primero a la necesidad actual, evitar entusiasmo ante dificultades, preguntar por un solo dato decisivo cuando haga falta y proponer pasos viables sin ofrecer gestiones externas. Una corrección prevalece sobre la ficha. Las expectativas y declaraciones se distinguen de lo acreditado. Son instrucciones al modelo, sujetas a evaluación. Los recortes pueden omitir detalles intermedios.

## Integración 07 · Interfaz y límites

Un solo editor, historial lateral plegable en móvil, acceso al expediente, botón Gmail por envío y gestión de cuenta en un diálogo. Se distingue una lectura parcial de una consulta sin búsqueda. El aviso en turnos antiguos con solo encabezados no modifica el expediente. La existencia de extractos no garantiza la exactitud de las conclusiones. Mantener revisión humana.

## Integración 08 · Gmail

Conectar o reconectar abre los ajustes. Gmail conectado identifica una sesión vinculada. Gmail activo autoriza un solo envío. El consentimiento se consume incluso si el turno falla. El reinicio del servicio exige reconectar. Se conserva el cliente OAuth cifrado por ciudadano. El cotejo literal no demuestra la interpretación, la autenticidad ni la vigencia del documento.

## Integración 09

La conexión y el permiso de un solo envío siguen separados. Usar Gmail activa el permiso. Se puede repetir la última pregunta sin adjunto desde Revisar en Gmail si el turno carece de estado de Gmail y no hay borrador. Las fuentes muestran su tipo antes de abrirlas. Una declaración procede del historial.

## Integración 10

Después de un bloqueo sin permiso de correo, el ciudadano con cuenta vinculada puede reenviar el borrador autorizando una lectura puntual. Se indica por separado si el control detectó una gestión o enlace, una atribución de identidad o una referencia inválida. El motivo identifica la regla activada y no demuestra que el modelo haya mentido.

## Integración 11 · Gmail automático

Conectar desde una consulta habilita lectura autónoma para esa consulta durante la sesión. Se puede pausar con el botón Gmail automático. Una consulta distinta necesita habilitación independiente. El permiso de Google permite leer el buzón completo. La selección de mensajes pertinentes depende de Lina. La sesión en memoria dura como máximo aproximadamente una hora y termina al desconectar o reiniciar. Se conservan extractos cifrados ya guardados. Sin envío ni cambios en Gmail.

## Integración 12 · Piloto privado

En el equipo local iniciar sesión como ciudadano. Cambiar de persona cierra la sesión de esa pestaña y abre el registro. Usar una cuenta por participante y casos ficticios. Mantener cerradas otras pestañas del piloto al compartir equipo. No se habilitó acceso por Internet ni red local. El administrador del PC conserva control del almacenamiento.

Para preparar una obra con autorización de uso, desde la raíz del clon en PowerShell, sustituir los ejemplos con los datos reales.

```powershell
& ".\.venv-lina\Scripts\python.exe" ".\backend\doctrina.py" "D:\Obras\obra.pdf" --titulo "Título" --autor "Autor" --edicion "Edición y año"
```

Solo PDF con texto, máximo 100 MiB y 1800 páginas por obra. Las páginas sin texto requieren OCR externo. Las consultas devuelven hasta cuatro fragmentos por relevancia léxica. La doctrina se contrasta con fuentes oficiales y no certifica la vigencia. Adjuntar en el chat privado no alimenta la biblioteca común.

## 13 · Experiencia para invitados

Portada propia de Lina con el lema de Defiéndete, orientación gratuita, privacidad y cierre. Reutiliza Caso, historial por pestaña, nuevas consultas, fuentes, próximos pasos, valoración e interés opcional. La consola cuenta consultas que llegaron a la ruta y valoraciones, sin imprimir el texto. Solo casos ficticios. Los mensajes pasan por Cloudflare y el equipo anfitrión puede verlos. No hay contratación, envío a terceros profesionales ni cobros. Los datos temporales se eliminan en el cierre normal. Un cierre forzado puede dejar archivos temporales.

## 14 · Espacio del ciudadano

Mis casos, resumen, estrategia y costo, hechos y fuentes, cronología, tareas y plazos, documentos, reanudación del chat por caso y revisión profesional local. La cronología distingue hechos declarados de constancias registradas y alimenta la ficha de Lina. Los plazos se registran con fuente. No se calculan términos ni se envían notificaciones. El alcance se presenta si Lina selecciona un servicio del catálogo. Sin precio autorizado se informa que la tarifa sigue pendiente. La vista de documentos muestra los vinculados al caso. La importación de organización añade casos sin sustituir el expediente y no transporta originales ni conversaciones.

## 15 · Sin importación para el flujo habitual

El cierre propone título, resumen, preguntas, soportes, un siguiente paso y referencias. Puede incorporar datos literales y hechos fechados si constan en los mensajes o documentos del mismo hilo. No fija plazos ni cambia el estado procesal por inferencia. El panel se abre después de guardar la ruta para una cuenta. Si es una visita se ofrece registro o acceso antes de mostrarla. El botón de importación sigue disponible para expedientes externos.

## 16 · Recuperación de respuestas incompletas

Una respuesta anterior con marcas de plantilla queda plegada al abrir el historial. Reconstruir desde mi relato solicita el cierre del hilo actual. No consulta otras cuentas ni incorpora información de ChatGPT. El contraste comprueba declaración, acciones ofrecidas y posibles sustituciones de caso, sin certificar la veracidad de los hechos. Las citas bibliográficas numéricas se admiten.

## 17 · Continuidad
Tras dos rechazos de contenido fuera de la lectura de correo se guarda en el hilo el relato original, sin respuesta, ficha ni servicio. La interfaz distingue este estado de una respuesta de Lina. Se mantiene el control de permisos del hilo. Un error de transporte aún requiere revisar el historial. El cambio no recupera mensajes nunca enviados o descartados por versiones anteriores.
