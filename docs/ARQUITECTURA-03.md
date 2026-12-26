# Defiéndete · Integración de Lina 03 y portada ciudadana

**Corte del 25 de diciembre de 2026.** La [comparación de ramas](https://github.com/lexrodriguezorg-lang/Defiendete/compare/ea32a703daf33c1f835448f5ec3326e417beb11e...2532ed822641723d1603e9bc0a00dd15d55a1358) muestra un commit y 21 archivos cambiados. Ingeniería modificó la indicación de longitud del adjunto en `Caso.jsx`. La portada tiene archivos independientes. Ambas líneas pueden avanzar a la vez. La aceptación de Lina queda pendiente de su ejecución real en Windows.

## Límites de trabajo

| Equipo | Archivos y decisión propia | Condición de entrega |
|---|---|---|
| 03 Producto | Portada y continuidad del borrador en `frontend/src/pages/` | Mantener `startDraft(text)`, navegar a `/caso` con `state.draftId` y preservar el borrador durante el acceso y las recargas de la misma pestaña. Sin texto privado en URL, analítica o almacenamiento permanente |
| 01 Ingeniería | `backend/agents/investigacion.py`, `assistant.py`, `backend/rag/`, `api/routes/chat.py` y arranque | El modelo decide. El servidor valida herramientas, argumentos, referencias y titular. Medir tiempo hasta el primer texto visible |
| 01 Expedientes | `backend/db/workspace.py`, `backend/api/routes/workspace.py`, autenticación y migraciones | Verificar dos cuentas con igual identificador de actuación, adjuntos y revisiones. Revisar cualquier cambio de persistencia por separado |
| 02 Inteligencia jurídica | Evaluación independiente con datos ficticios | Contrastar la respuesta con evidencia seleccionada, correcciones y límites de cada fuente. Registrar cada fallo reproducible |
| 05 Verificación y 00 Dirección | Pruebas de integración y decisión de aceptación | Revisar diferencias, evidencias y riesgos antes de promover una versión. Mantener `main` intacta |

Cualquier modificación de `Caso.jsx`, `draft.js`, `linaStream.js` o de los contratos HTTP exige coordinación entre 01 y 03. El borrador inicial queda en `sessionStorage` por hasta ocho horas, se vincula al primer titular autenticado y se elimina al enviarlo, descartarlo, cerrar sesión o cerrar la pestaña. No se envía automáticamente.

## Contrato observado en 2532ed8

- FastAPI sirve React y la API en `127.0.0.1:8010`. `GET /health` devuelve `service=defiendete-lina-local` y `version=03`. Este resultado solo indica disponibilidad del servidor.
- Con sesión ciudadana, `GET /api/workspace` y `PUT /api/workspace` leen y actualizan actuaciones. `GET /api/chat/lina?thread=…` devuelve `turns` y `revision`. El historial público de la cuenta omite la traza interna de investigación.
- `POST /api/chat/extract` recibe un TXT o PDF con texto de hasta 5 MB, hasta 40 páginas y entrega hasta 96 000 caracteres con indicador de recorte. Las herramientas documentales acceden a los extractos enviados al chat, con una ventana de hasta 60 turnos previos. Los originales del expediente requieren un acceso distinto.
- `POST /api/chat/lina` recibe `thread`, `text` de hasta 4500 caracteres, `request` UUID, `revision` y `document` opcional. El servidor resuelve el titular desde la sesión. Un conflicto de revisión produce HTTP 409. El flujo NDJSON contiene metadatos, fragmentos `delta` y un cierre con `done`, revisión y referencias, o un error. Ante un corte, recuperar historial y comprobar el UUID antes de reenviar.
- La ruta invoca `investigate()` en lugar del antiguo selector por vocabulario. Lina puede responder directamente o pedir hasta cuatro operaciones locales y seleccionar hasta cuatro referencias. La respuesta final sigue siendo generativa. La búsqueda documental por palabras y los filtros de salida conservan límites que debe medir 02.

## Riesgos que condicionan la aceptación

1. **Modelo.** `run_local.py` y `chat.py` exigen un modelo local de familia `gemma3` e instrucciones presentes. `assistant.py` conserva el SYSTEM completo y agrega reglas. La comprobación de familia no garantiza 4B ni identidad de los pesos. Confirmar tamaño y versión local, comparar el mismo saludo directo e integrado y verificar ausencia de consultas ajenas.
2. **Investigación.** Una decisión inválida puede dejar el turno sin referencias. Varias llamadas al modelo preceden al primer fragmento visible. Registrar herramienta, estado y referencias reales. Bloquear aceptación ante una ejecución fingida, una fuente sin respaldo o una filtración. Las pruebas heredadas de `test_retrieval` no validan el criterio de Lina 03.
3. **Actualización.** `scripts/lina_git.py` valida una rama fija. El clon de 02 no recibe 03 y el lanzador 03 tampoco acepta automáticamente una rama de diseño. Para una prueba conjunta usar una copia de integración aislada, con rama del lanzador alineada por 01 y datos temporales. No ejecutar dos instancias en 8010. La sesión normal reutiliza el directorio de datos de 02.
4. **Privacidad.** No publicar `LINA-03-*.jsonl`, rutas locales, adjuntos, claves o bases en GitHub o canales compartidos. El informe local incluye inventario de archivos, preguntas y fragmentos. Comunicar solo evidencia técnica anonimizada.

## Verificación independiente

Se cotejaron los 123 archivos de 2532ed8 con sus identificadores Git. En copia aislada Linux pasaron 29 pruebas del grupo de backend, 9 adicionales de proveedor, 5 del actualizador y 3 de flujo en Node. La compilación React con dependencias instaladas terminó correctamente. En Chromium y FastAPI se verificó la portada original de 03 → acceso → registro ficticio → chat con el borrador intacto. Sin inferencia simulada. La nueva portada debe repetir el mismo recorrido en móvil y escritorio.

Para reproducir, ejecutar en `backend` los comandos `python -m unittest test_autonomia test_lina test_fidelidad test_central_juridica test_retrieval tests_workspace` y `python -m unittest discover -s tests`. En `scripts` ejecutar `python -m unittest test_lina_git`. En `frontend`, `node --test draft.test.mjs linaStream.test.mjs` y `npm run build`. Para Windows queda pendiente `INICIAR.cmd --test` desde el clon de Ingeniería 03 con el modelo local, seguido de revisión humana del informe. El ensayo automático no sustituye la evaluación de la orientación jurídica.

## Integración en producto/portada-ciudadana-03

El corte de Producto conserva el motor de 2532ed8. Ajusta la rama del actualizador, la apertura de la raíz y el perfil predeterminado Portada03. La versión de salud es 03-portada para distinguir ambas aplicaciones en 8010. Solo ejecutar una edición a la vez. Una variable DEF_LINA_HOME explícita sustituye el perfil predeterminado.

Para reproducir la prueba del recorrido ciudadano, usar un laboratorio aislado con el backend instalado, la interfaz compilada, Playwright para Python y Chromium. No iniciar Ollama. Ejecutar desde la raíz `python qa02/portada.py`. Se puede indicar el ejecutable mediante CHROMIUM_PATH. El programa usa un perfil temporal y no instala dependencias.

Resultados en Linux con Chromium y FastAPI

- Seis anchos entre 320 y 1440 px. Navegación por tres ejemplos, secciones y protección del borrador propio.
- En 390 y 1440 px, el borrador llegó al chat después del alta sin enviar una consulta automática. Con el servidor de Ollama ausente, se observó un único intento manual, un error visible y el borrador conservado.
- Pasaron las 46 pruebas del corte original y cuatro controles estructurales de evaluación. Los turnos con Gemma local y el lanzamiento desde Windows quedan pendientes.
