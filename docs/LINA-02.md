# Defiéndete · Plan de validación de Lina 02

Dirección prueba como ciudadano y decide qué corregir. Ingeniería prepara cada versión, reproduce los defectos, añade una prueba por regresión y entrega el paquete actualizado. Se valida una etapa a la vez. Ningún otro agente, publicación ni mezcla con main forma parte de esta ronda.

## Secuencia de aceptación

| Etapa | Entrega de ingeniería | Validación de Dirección | Criterio de cierre |
|---|---|---|---|
| 1 · Arranque y conversación | ZIP con INICIAR.cmd y prueba real opcional | Abrir, registrarse, mencionar «Cedro 84» y preguntar por la clave después de recargar | Texto progresivo de Lina, recuerda la clave y no repite el turno |
| 2 · Calidad de recepción | Ajustar preguntas y contexto con las correcciones de la etapa 1 | Contar el cobro en seis o más turnos y corregir una fecha | Sigue después del quinto turno, utiliza la corrección, explica lo pendiente y no inventa plazos ni tarifas |
| 3 · Expediente y fuentes | Verificar conexión al índice disponible y revisar pasajes recuperados | Crear otra actuación para una posible denuncia. Adjuntar un TXT ficticio y abrir las fuentes del turno | Historias separadas, fragmentos pertinentes y vínculo pendiente hasta registrar soporte. «Sin conectar» deja abierta la etapa |
| 4 · Revisión de riesgos | Repetir pruebas con dos titulares, desconexión, reinicio y diez preguntas de control | Señalar cualquier consulta que Lina diga haber hecho o dato de otra actuación | Cero filtraciones, cero verificaciones fingidas y cero duplicados en el conjunto de control. Revisión humana de citas y vigencia antes de considerar un uso real |

Al primer fallo, informar el número de etapa, lo observado y lo esperado. Adjuntar solo ESTADO-LINA.txt si es útil. Ingeniería devuelve corrección, prueba y alcance pendiente. Si aparece un dato de otra persona o una actuación inventada, se detiene la aceptación. La decisión de integrar la rama requiere nueva validación de Dirección.

## Revisión del trabajo anterior

- Se partió de la reactivación local 7b6caba. El expediente privado procede de 8c28e66 y la consulta de solo lectura procede de Central RC1. Se contrastó el parche 01 y las versiones de recepción anteriores. Las pruebas previas con Qwen y los resultados del extractor quedan como antecedentes independientes.
- El proxy de la configuración anterior apuntaba a 8000. Con el servidor en 8010, la interfaz podía recibir ECONNREFUSED. El 404 de /api/setup/status corresponde a una petición a una ruta ausente. También aparece en páginas de Di-sonante que usaban el puerto 3000. No se identificó el proceso emisor de aquellas solicitudes.
- La interfaz React existente se sirve desde el mismo FastAPI en 127.0.0.1:8010. El lanzador busca el modelo instalado, inicia Ollama si hace falta, verifica que el servicio escuche solo localmente en Windows y no instala otro modelo. Si Ollama ya existe, conserva su configuración.
- Se sustituyó la recepción anterior en /caso. Las rutas antiguas de diagnóstico y pago están fuera del servidor piloto. Las páginas informativas heredadas no acreditan servicios ni precios disponibles en esta versión.
- La compilación y las pruebas de componentes se ejecutan en Linux. Windows, la calidad del modelo personalizado, la latencia, la lectura del corpus instalado, la GPU y la continuidad tras reiniciar el PC requieren comprobación local.

## Qué registra cada actuación

En Mi expediente → Hechos y verificación → Actualizar contexto y verificación, anotar autoridad, referencia, calidad, estado declarado, fuentes y preguntas pendientes. Usar una ficha para el cobro y otra para la posible noticia criminal. Anotar la fuente y la fecha de cada verificación manual. Un vínculo declarado requiere indicar un soporte. El sistema no comprueba la autenticidad de ese soporte ni acredita la existencia del proceso.

El chat usa la ficha seleccionada, el texto, el extracto aportado, los pasajes locales y una ventana reciente del historial. La base conserva los turnos completos. El contexto de inferencia es limitado y puede recortar pasajes o mensajes largos. Un corte descarta el turno incompleto. La ficha inicial puede permanecer. El chat acepta TXT UTF-8 o PDF con texto de hasta 5 MB y 40 páginas, sin OCR. Se puede revisar el extracto de hasta 3200 caracteres. Los originales conservados en el expediente no se leen automáticamente.

## Biblioteca y acceso externo

La biblioteca se activa en el chat cuando hay términos jurídicos reconocidos o una referencia normativa. Los saludos y las preguntas de identidad sin asunto jurídico no necesitan documentos. Se ignoran los títulos automáticos para la búsqueda. Las preguntas de seguimiento sobre normas pueden usar términos de hasta tres mensajes recientes del ciudadano. La selección por palabras puede omitir temas o incluir coincidencias imperfectas. El filtro de atribuciones bloquea algunos cargos ficticios y señala las respuestas afectadas en el historial sin borrarlas.

La búsqueda local de solo lectura devuelve hasta tres fragmentos. Se busca una sola biblioteca_juridica.sqlite3 de Central bajo D:\InteligenciaArtificial o D:\DefiendeteDemo. Como segunda opción se lee D:\InteligenciaArtificial\Conocimiento\lina_indice_v1.json de hasta 96 MiB. La variable LINA_BIBLIOTECA permite indicar la ruta completa. Si hay varias bibliotecas no se mezclan. La tercera opción es Qdrant local ya activo en 6333, colección corpus_legal, por palabras en un máximo de 2000 registros. No se instalan modelos de embeddings. El buscador no acredita la vigencia de los textos.

- [Rama Judicial · CPNU](https://www.ramajudicial.gov.co/pregunta-cpnu) permite la consulta ciudadana por radicado en [el portal](https://consultaprocesos.ramajudicial.gov.co/). Guardar manualmente la fecha y la fuente. La ausencia de un resultado no prueba inexistencia.
- [Fiscalía · Consulta su denuncia](https://consulta-web.fiscalia.gov.co/) queda a cargo del usuario autorizado. Respetar la validación humana, los controles de acceso y las reservas. No se envían datos del expediente desde el chat.
- Para automatizar se requiere confirmar una vía oficial autorizada, alcance y condiciones de uso. No se habilitó automatización en estos portales. Una futura herramienta deberá devolver fuente, fecha, alcance y evidencia o fallo. El modelo no concede permisos. Hoy el servidor rechaza llamadas a herramientas y filtra por oración algunas atribuciones y citas sin respaldo. El control por patrones puede omitir formulaciones o bloquear frases válidas.

## Privacidad y pruebas reproducibles

Datos de prueba separados por cuenta, actuación y revisión. El contenido se cifra con Fernet. Los identificadores de cuenta e índices quedan en claro. La clave y la base viven en el mismo perfil de Windows. Esto no protege frente a quien tenga acceso a ese perfil. La sesión se conserva por pestaña y caduca a las ocho horas. Sal de la sesión y cierra las pestañas al terminar. Las exportaciones manuales pueden contener datos en claro. No reutilizar expedientes o contraseñas reales.

El archivo ESTADO-LINA.txt contiene el último diagnóstico. El registro rotativo metricas.log bajo el perfil consigna resultado, tiempos, memoria del servidor y, cuando existen, tokens y VRAM del modelo. No incluye los mensajes. No se transmite automáticamente. PROBAR-LINA.cmd hace una presentación y dos turnos adicionales mediante la API real en una base temporal. Comprueba la ausencia de búsqueda en la presentación, la memoria de un código aleatorio y la separación de actuaciones. Dirección evalúa la calidad del texto.

Ingeniería puede ejecutar desde backend los comandos `python -m unittest discover -s tests -v` y `python -m unittest test_lina test_retrieval tests_workspace test_central_juridica -v`. Desde frontend se usan `node --test linaStream.test.mjs` y `npm run build`. Para construir desde GitHub, INICIAR.cmd necesita red para obtener las dependencias fijadas y Node con npm para compilar cuando faltan los recursos del ZIP.
