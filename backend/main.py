"""Defiéndete — API principal."""

import sys
import logging

from fastapi import FastAPI
from pathlib import Path
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.middleware.trustedhost import TrustedHostMiddleware
import structlog

from config import get_settings
from api.routes import auth, workspace, chat, gmail

settings = get_settings()


def _configure_logging(debug: bool) -> None:
    """
    Configura structlog integrado con el stdlib logging de Python.

    Usa stdlib.LoggerFactory() — compatible con uvicorn/Railway porque
    stdlib Logger tiene los atributos .disabled e .isEnabledFor() que
    algunos procesadores de structlog necesitan.

    - debug=True  → salida coloreada en consola (desarrollo)
    - debug=False → JSON por línea (Railway, Datadog, CloudWatch)
    """
    shared_processors: list = [
        structlog.stdlib.add_logger_name,
        structlog.stdlib.add_log_level,
        structlog.stdlib.PositionalArgumentsFormatter(),
        structlog.processors.TimeStamper(fmt="iso"),
        structlog.processors.StackInfoRenderer(),
        structlog.processors.UnicodeDecoder(),
    ]

    renderer = (
        structlog.dev.ConsoleRenderer()
        if debug
        else structlog.processors.JSONRenderer()
    )

    structlog.configure(
        processors=shared_processors + [renderer],
        wrapper_class=structlog.stdlib.BoundLogger,
        context_class=dict,
        # stdlib.LoggerFactory() → devuelve un logging.Logger estándar;
        # PrintLoggerFactory() devuelve PrintLogger que NO tiene .disabled
        logger_factory=structlog.stdlib.LoggerFactory(),
        cache_logger_on_first_use=True,
    )

    # Configurar stdlib logging para capturar también los logs de
    # uvicorn, httpx, sqlalchemy, etc.
    logging.basicConfig(
        format="%(message)s",
        stream=sys.stdout,
        level=logging.DEBUG if debug else logging.INFO,
        force=True,
    )


_configure_logging(debug=settings.debug)

app = FastAPI(
    title=settings.app_name,
    description="Plataforma de asistencia legal inteligente para Colombia",
    version="0.1.0",
    docs_url="/docs" if settings.debug else None,
    redoc_url="/redoc" if settings.debug else None,
)

# El perfil de validación monta solo las rutas activas de Lina.
app.add_middleware(TrustedHostMiddleware, allowed_hosts=["127.0.0.1","localhost"])

@app.middleware("http")
async def local(request, call_next):
    origin = request.headers.get("origin")
    if origin and origin not in {str(request.base_url).rstrip("/"), "http://127.0.0.1:3010"}:
        return JSONResponse({"detail":"Origen no permitido"}, 403)
    reply = await call_next(request)
    reply.headers.update({"Cache-Control":"no-store", "X-Content-Type-Options":"nosniff",
        "Referrer-Policy":"no-referrer", "X-Frame-Options":"DENY",
        "Content-Security-Policy":"default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'"})
    return reply

app.include_router(auth.router, prefix="/api/auth")
app.include_router(workspace.router, prefix="/api/workspace")
app.include_router(chat.router, prefix="/api/chat")
app.include_router(gmail.router, prefix="/api/gmail")

@app.get("/health")
async def health():
    return {"service":"defiendete-lina-local","version":"14","status":"ok"}

dist = Path(__file__).resolve().parents[1] / "frontend" / "dist"
if (dist/"assets").is_dir():
    app.mount("/assets", StaticFiles(directory=dist/"assets"))
    @app.get("/{path:path}")
    async def ui(path: str):
        if path.split("/")[0] == "api":
            return JSONResponse({"detail":"Ruta no disponible"}, 404)
        return FileResponse(dist/"index.html")
