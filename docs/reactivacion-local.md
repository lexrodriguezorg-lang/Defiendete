# Reactivación 1.0 - inferencia local
Esta rama añade una modalidad de **desarrollo** sin consumo obligatorio de Anthropic. El proveedor original sigue siendo el predeterminado. No se ha cambiado la versión pública.

## Preparación
1. Instalar Ollama en el mismo equipo donde se ejecutará FastAPI. Elegir un modelo compatible con el hardware y descargarlo explícitamente (`ollama pull <modelo>`); iniciar Ollama. Desactivar las funciones de nube de Ollama con la variable `OLLAMA_NO_CLOUD=1` antes de iniciarlo y comprobar en sus logs `Ollama cloud disabled: true` (ver https://docs.ollama.com/faq). La API local compatible con Anthropic escucha normalmente en `http://127.0.0.1:11434`.
2. Copiar `backend/.env.local.example` a `backend/.env` (no subirlo al repo). Establecer `OLLAMA_MODEL` al nombre exacto del modelo instalado. `OLLAMA_VISION_MODEL` es opcional y requiere un modelo con soporte de imágenes. No se usan claves de pago en modo local.
3. Arrancar las dependencias existentes desde la raíz con `docker compose up -d`. Verificar que el modelo de embeddings local esté descargado en la caché antes de ejecutar el backend (el código existente activa modo offline); cargar y verificar el corpus de Qdrant de 384 dimensiones. No reiniciar ni borrar un corpus previo para probar.
4. Desde `backend`, instalar las dependencias y ejecutar `python -m unittest discover -s tests -v` y `uvicorn main:app --port 8000`. Desde `frontend`, `npm ci` y `npm run dev`.
5. Probar el flujo únicamente con casos ficticios. Los diferentes agentes conservan sus prompts, pero la calidad, el contexto, JSON, auditoría y latencia de modelos locales deben medirse. Imágenes se deshabilitan explícitamente si no se configura un modelo multimodal. El modo Ollama no acepta endpoints remotos ni entornos de producción.

## Límites de esta entrega
No sustituye la implementación de persistencia, auth, seguridad, fuentes jurídicas verificadas, pagos reales o eliminación de fallbacks simulados. Tampoco acredita precisión jurídica. Requerimos una prueba integral con un modelo real y el corpus; no usar la rama con datos de usuarios. Para Anthropic se conserva la selección de modelos existente y se exige una API key explícita.
