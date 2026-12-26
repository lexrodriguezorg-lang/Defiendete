# Lina · Portada ciudadana 03 · Actualizar y abrir desde PowerShell

Para Windows con Git, Python 3.12 x64, Node.js con npm y el modelo local `lina` ya instalado en Ollama. En la primera ejecución se requiere Internet para GitHub, PyPI y npm. El código de la rama de integración se ejecuta en tu equipo. Usa solo datos ficticios durante el piloto.

```powershell
& {
    $d = 'D:\Descargas\Defiendete-Portada03'
    $u = 'https://github.com/lexrodriguezorg-lang/Defiendete.git'
    if (!(Test-Path $d)) {
        git clone --depth 1 --single-branch -b producto/portada-ciudadana-03 $u $d
        if ($LASTEXITCODE) { throw 'No se pudo descargar Lina.' }
    }
    if ((git -C $d remote get-url origin) -cne $u -or (git -C $d branch --show-current) -cne 'producto/portada-ciudadana-03') { throw 'Revisa la carpeta de Lina.' }
    & "$d\INICIAR.cmd"
}
```

En adelante basta con ejecutar `& 'D:\Descargas\Defiendete-Portada03\INICIAR.cmd'`. El lanzador verifica el origen y la rama, obtiene los cambios y avanza únicamente si conserva el historial local. Si existen cambios sin guardar en Git, se detiene. Si falla la conexión al repositorio, intenta arrancar con la copia local. Reinstala dependencias al cambiar sus archivos de versión y recompila la interfaz al cambiar su código. No modifica el clon anterior ni descarga modelos.

Si ya hay una instancia de esta edición abierta en 8010, se abre otra pestaña sin reemplazarla. Para actualizar primero pulsa Ctrl+C en la ventana que la ejecuta. La ventana nueva debe permanecer abierta mientras usas Lina. Si el navegador no abre, visita [la portada](http://127.0.0.1:8010/). Si aparece un error, comparte el mensaje sin datos privados.

Esta edición usa un perfil separado en `%LOCALAPPDATA%\Defiendete\Portada03` salvo que definas `DEF_LINA_HOME`. Detén otra edición de Defiéndete antes de usar 8010. Revisa la [prueba ciudadana](LEEME.txt), la [auditoría de Ingeniería](docs/ARQUITECTURA-03.md) y los [criterios de evaluación](qa02/README.md). El resto de esta página describe servicios históricos inactivos en esta rama.

---

# ⚖️ Defiéndete — Servicio Legal Digital

**Plataforma de asistencia legal inteligente para Colombia.**

Democratiza el acceso a la estrategia legal. Por $30K-$150K COP, cualquier colombiano recibe un diagnóstico legal preciso, una estrategia documentada con artículos reales y sentencias verificadas, y documentos listos para radicar.

## 🏗️ Stack Técnico

| Componente | Tecnología |
|-----------|-----------|
| Orquestación | LangGraph (Python) |
| LLM Agentes | Claude Sonnet 4 (Anthropic) |
| LLM Auditor | Claude Opus 4 (Anthropic) |
| Base Vectorial | Qdrant |
| Embeddings | sentence-transformers local (OpenAI opcional) |
| Backend | FastAPI |
| Frontend | React SPA |
| DB | PostgreSQL |
| Cola | Celery + Redis |
| Pagos | Wompi |

## Desarrollo sin API de pago

Consulta [la guía de reactivación local](docs/reactivacion-local.md). El modo Ollama es solo para pruebas con datos ficticios; el proveedor Anthropic original se conserva.

## 🚀 Setup Rápido

### 1. Clonar y configurar

```bash
cp .env.example .env
# Editar .env con tus API keys
```

### 2. Levantar servicios (Qdrant + PostgreSQL + Redis)

```bash
docker-compose up -d
```

### 3. Instalar dependencias Python

```bash
cd backend
pip install -r requirements.txt
playwright install chromium  # Para el scraper de Rama Judicial
```

### 4. Cargar el corpus legal

```bash
# Scrape e indexar todo el catálogo de leyes
python scripts/seed_corpus.py --scrape

# Probar que las queries RAG funcionen
python scripts/seed_corpus.py --test

# Demo del agente de triaje
python scripts/seed_corpus.py --triage
```

### 5. Arrancar el servidor

```bash
cd backend
uvicorn main:app --reload --port 8000
```

### 6. Probar

- API Docs: http://localhost:8000/docs
- Diagnóstico: `POST /api/cases/diagnose`
- Pipeline completo: `POST /api/cases/process`

## 📁 Estructura del Proyecto

```
justicia/
├── docker-compose.yml
├── backend/
│   ├── main.py              # FastAPI
│   ├── config.py             # Settings
│   ├── agents/
│   │   ├── graph.py          # LangGraph pipeline
│   │   ├── triage.py         # Agente Triaje
│   │   ├── specialists/      # Agentes por rama del derecho
│   │   ├── writer.py         # Agente Redactor
│   │   └── auditor.py        # Agente Auditor (QA)
│   ├── rag/
│   │   ├── qdrant_client.py  # Cliente Qdrant
│   │   ├── embeddings.py     # Servicio de embeddings
│   │   └── retriever.py      # Búsqueda semántica
│   ├── ingestion/
│   │   ├── scrapers/         # Scrapers de fuentes legales
│   │   ├── parsers/          # Parser de leyes por artículo
│   │   └── pipeline.py       # Pipeline de ingesta
│   └── api/routes/           # Endpoints REST
└── scripts/
    └── seed_corpus.py        # Carga y test del corpus
```

## 🔄 Pipeline de Agentes

```
Usuario → Triaje → [Pago] → Especialista → Redactor → Auditor
                                              ↑           ↓
                                              └─ Rewrite ←┘ (max 3 ciclos)
```

## ⚖️ Disclaimer

Esta herramienta proporciona INFORMACIÓN LEGAL ESTRUCTURADA, NO constituye asesoría jurídica profesional. Los documentos generados son plantillas basadas en legislación vigente verificada que usted debe revisar antes de presentar.

---

Hecho con 🔥 a las 4 AM desde La Dorada, Caldas 🇨🇴
