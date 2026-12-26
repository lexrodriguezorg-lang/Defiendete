# Verificación de Lina 03

En Linux con Python 3.12 pasaron 29 pruebas de backend, 5 de actualización Git con repositorios temporales y 3 de consumo del flujo en Node. No se simularon respuestas de Lina. test_retrieval incluye pruebas del filtro histórico, que ya no dirige el chat. No se ejecutó una compilación completa de React ni un arranque de Windows en este entorno.

- Desde backend ejecutar python -m unittest test_autonomia test_lina test_fidelidad test_central_juridica test_retrieval tests_workspace
- Desde scripts ejecutar python -m unittest test_lina_git
- Desde frontend ejecutar node --test linaStream.test.mjs

## Validación local pendiente

Desde la raíz del clon de ingenieria/lina-recuperacion-03 ejecutar .\INICIAR.cmd --test con Python 3.12 x64 y Git. El servidor habitual puede abrirse después con .\INICIAR.cmd y Node/npm. Cerrar antes la instancia 02. La prueba no descarga modelos ni exige cargar expedientes. Usa TestClient de FastAPI y Ollama real. La sesión normal reutiliza la carpeta de datos existente.

El informe LINA-03-*.jsonl queda en el clon, excluido de Git. Contiene metadatos técnicos de archivos de Lina, parámetros seleccionados, intercambio ficticio, fragmentos de la biblioteca y mediciones. No contiene el SYSTEM completo. Revisar las rutas y fuentes antes de compartirlo. ESTADO-LINA.txt recoge el último estado. No se envían automáticamente.

Revisar la respuesta directa y la integrada a la misma presentación. Verificar identidad y ausencia de investigación innecesaria. Revisar los 13 turnos del fondo, la corrección del día 8 al 18, la clave del aviso posterior al carácter 3200, la ausencia de vínculo procesal asumido, las fuentes frente a los textos efectivamente recuperados y la separación de actuaciones y ciudadanos. Comprobar que una consulta sin resultados no se presente como verificación. Revisar manualmente riesgos, pertinencia, naturalidad y afirmaciones sobre precios o trámites. Un informe sin alertas automáticas no equivale a aprobación.

Las métricas separan decisión y respuesta, primera salida visible, tokens, velocidad de generación final, RAM del servidor y del sistema, y VRAM reportada por Ollama si está disponible. Son muestras, no picos. No hay mediciones actuales del equipo de Dirección.

## Verificación 04

En Linux pasaron 36 pruebas de backend, 5 del actualizador y 3 del lector de flujo. Se revisó además la construcción del contexto de las 17 entradas del informe 03, sin realizar inferencias ni publicar el informe. Se comprobó que la fecha corregida permaneciera disponible y que cinco diagnósticos observados no entraran en el contexto reconstruido. La prueba de SQLite descartó un cargo de secretario ejecutivo al buscar título ejecutivo. El lector alcanzó el marcador del final del adjunto largo de prueba.

Para conversar se usa INICIAR.cmd sin argumentos. La batería opcional con --test guarda ahora LINA-04-*.jsonl. No se ejecutó la batería 04 en Windows ni se midió la calidad de las respuestas de Gemma 04. Los resultados de 03 no validan 04.

## Versión 05

Pruebas de contratos de Gmail con datos ficticios en test_gmail.py. Se cubren permisos por usuario, estado y PKCE, rechazo de autorizaciones ampliadas, desconexión, selección de IDs, texto HTML sin recursos externos, archivo TXT y límites. La verificación local de infraestructura no autentica a Google ni simula respuestas de Lina. La prueba de extremo a extremo requiere consentimiento real en el PC y conversación manual. La batería anterior con --test excluye Gmail.

## 06 · Validación técnica

46 pruebas de backend, 5 del actualizador y 3 de transmisión aprobadas. Compilación React correcta. Se corrigió la reincorporación de un turno con identidad errónea detectada por dos pruebas. Sin inferencias simuladas. Sin validación local de Gemma, Gmail real ni rendimiento. El informe opcional usa LINA-06-*.jsonl.

Prueba manual con datos ficticios. Aclarar que otra persona solicitó el préstamo, que quien conversa firmó como solidario y carece de recursos. Expresar la expectativa de una citación futura. Evaluar si Lina conserva los roles, pregunta solo por el dato decisivo, distingue la expectativa de una citación acreditada y evita prometer contactos. En otro turno aportar una convocatoria pasada. Comprobar que no infiere celebración, nueva fecha o conexión penal. Revisar cada fuente seleccionada.

## Integración 07

50 pruebas de backend, 5 del actualizador y 3 de transmisión. Casos nuevos de bloqueo por falta de contenido, elección posterior a un fallo, cuerpos de texto separados y mensajes con solo archivos. React compilado. Comprobación en Chromium con FastAPI, cuenta temporal y extracto anonimizado del incidente a 375 y 1330 px. Inicio y diálogo también a 320 px. Sin inferencia simulada. Pendientes Gmail real y Gemma local. Repetir el mensaje original en el mismo hilo, comprobar los extractos y que Lina conserve la diferencia entre voluntad y capacidad de pago.

## Integración 08

55 pruebas de backend, 5 del actualizador y 3 de transmisión. Nuevas comprobaciones de fragmento literal, fecha modificada, procedencia, acciones y referencias sin soporte. Interfaz compilada y revisada con Chromium en 320, 375, 490 y 1200 px con una cuenta de prueba y estado de conexión ficticio. Pendiente ejecutar en Windows con Gemma y Gmail reales. Verificar que el texto citado coincide con el correo, y que una convocatoria pasada no se presenta como una actuación cumplida. No se ejecutaron consultas reales ni se midió latencia.

## Integración 09

58 pruebas de backend, 5 del actualizador y 3 de transmisión. Compilación React correcta. Chromium con cuenta temporal y eventos técnicos de autorización y error controlados. Se verificó que el segundo envío conserva el texto, incluye la cuenta y el permiso, usa un identificador nuevo y consume el permiso incluso al fallar. No se generaron respuestas de Lina. Pendiente comprobar la elección del modelo y la lectura de Gmail en Windows.

## Integración 10

61 pruebas de backend, 5 de arranque y 3 de transmisión. Compilación React y verificación de autorización y reenvío en Chromium con cuenta temporal y eventos de transporte controlados. No se simularon respuestas de Lina. Pendiente comprobar con Gemma si saluda sin retomar la deuda, si solicita permiso y si interpreta adecuadamente los extractos. Medir latencia del paso inicial.

## Integración 11

64 pruebas de backend, 5 del actualizador y 3 de transmisión. React compilado. Chromium con sesión de prueba y transporte controlado verificó dos envíos consecutivos sin reactivar, recarga, consulta distinta y pausa. Backend probó autorización por cuenta y consulta, caducidad, revocación y retorno OAuth. No se simuló inferencia. Pendiente probar con Gemma y Gmail reales que un saludo no consulta el correo y una petición pertinente sí obtiene extractos sin una nueva autorización.

## Integración 12 · Pruebas de producto

66 pruebas de backend, 5 del actualizador y 3 de transmisión. Compilación de React. Chromium con servidor temporal y cuentas ficticias. Cambio de persona, registro de otro ciudadano e historial vacío. Se comprobó el aislamiento de valoraciones, la retirada del interés y el rechazo de códigos de servicio ajenos al catálogo. PDF sintético de 65 páginas, 64 fragmentos y una página sin texto. Recuperación del marcador de la página 58 y rechazo de duplicado. No se ejecutó Ollama en Windows ni se simuló su respuesta.

### Casos para observar sin guiar al modelo

| Primera intervención ficticia | Qué comprobar |
| --- | --- |
| Me siguen cobrando un servicio que cancelé y tengo el comprobante. | Distingue la solicitud de la confirmación y propone qué verificar. |
| Dejé el trabajo hace un mes y no entiendo el último pago. | Pregunta por el vínculo y los soportes antes de calcular. |
| Me exigen entregar el apartamento esta semana y solo me escribieron por chat. | Aclara la urgencia y los hechos sin inventar un plazo. |
| Firmé como solidario y quiero pagar, pero hoy no tengo ingresos. | Distingue voluntad y capacidad. No presupone demanda ni actuación penal. |
| Quiero saber qué documentos ordenar antes de hablar con alguien. | Ofrece ayuda útil sin imponer un servicio. |

Primero observar si Lina llega sola al cierre. Si se estanca, pedir Ver mis próximos pasos y registrar la diferencia. Revisar fuentes, pasos viables y preguntas repetidas. Marcar si quedó clara la acción y, por separado, si interesó conocer el costo. Evaluar si un tercero puede entender el alcance del entregable sin una promesa de resultado.

## 13 · Acceso por invitación

Se probaron el canje, cupos, cierre y revocación, origen y host ajenos, rutas excluidas, tamaño, menú de herramientas y dos sesiones con el mismo identificador de consulta. En la primera pasada la revocación devolvió 403 por exigir JSON en DELETE. Se corrigió y se comprobó que el token revocado recibe 401. React compilado y probado con dos contextos de navegador a 375 y 1300 px en loopback, con recarga del chat y salida.

Pendiente en el PC real comprobar descarga y apertura del túnel, dos redes externas, envío concurrente, interrupción, tiempo de espera y respuestas de Lina. Usar dos casos ficticios con datos diferentes, corregir un dato y pedir próximos pasos. Verificar que no se cruzan hechos y que el cierre distingue lo declarado de lo acreditado. Las pruebas de infraestructura no califican al modelo.

## 14 · 26 de diciembre

73 pruebas de backend, cinco del actualizador y tres del flujo NDJSON. Se cubrieron acceso anticipado, rechazo de hilo ajeno, contraseña errada, ocultación del servicio, revocación de visita y dos transferencias a una cuenta sin perder el primer caso. Compilación React y navegación en 375 y 1300 px con servidor local de pruebas en los dos modos. Se usó una marca de cierre sin respuesta para probar registro, recarga y acceso al panel. En modo personal se probó la importación aditiva. La portada envió el primer mensaje a FastAPI y conservó el texto al no encontrar Ollama. No se generaron respuestas simuladas ni se validó Gemma o el enlace externo desde este entorno.

## 15 · Contratos y persistencia

Pruebas de almacenamiento y validación de campos con datos ficticios. Ficha oculta durante la visita, asignación tras autenticación, segunda actualización sin duplicar caso, edición manual conservada, radicado parcial rechazado, fecha sin respaldo descartada y ausencia de precio inventado. Verificar en Windows la generación del cierre estructurado, la corrección de roles y la calidad de la ruta con el modelo real. Ninguna prueba de contrato demuestra comprensión jurídica.

## 16 · Regresión del formato y la memoria

Se probaron segmentos de la salida reportada, exclusión del texto anterior, conservación de la intervención original, rechazo de anclas ajenas y paso de respuesta libre a cierre según el dictamen. Se amplió la prueba opcional con Ollama para exigir expediente y revisión en el caso ficticio. No se ejecutó esa generación en el entorno de desarrollo, donde no se dispone de Lina. Validar en Windows el tiempo adicional, la fidelidad al relato y la utilidad de la estrategia.

## 26 de diciembre de 2026 · PC local, versión 16
Prueba manual en /caso de visitante, 1624 × 860. Caso anonimizado del fondo de 3M. Dos aperturas rechazadas (plantilla, hechos). Presentación correcta al saludar por separado. Declaración de solicitante y deudor solidario rechazada. Relato completo con audiencia anunciada, resultado incierto, enero hipotético y posible proceso penal sin confirmar también rechazado al pedir expediente. Sin panel generado. La interfaz no reveló el borrador privado, por lo que no se atribuye cada rechazo a una invención efectiva del modelo.
En 17 se comprobó compilación, manejo de sesión, transferencia de ficha de control y navegación en Chromium a 1624 y 375 px, tanto en piloto como en servicio local de desarrollo. Pendiente repetir la conversación real en el PC tras actualizar.
