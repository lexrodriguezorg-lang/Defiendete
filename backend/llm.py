"""Selección explícita del proveedor LLM; nunca cambia a una API de pago automáticamente."""
from typing import Literal
from urllib.parse import urlsplit

from config import Settings, get_settings

Role = Literal["triage", "specialist", "auditor", "vision"]

def _validate_local(settings: Settings) -> str:
    if settings.app_env.lower() not in {"development", "dev", "local", "test"}:
        raise ValueError("Ollama local está habilitado únicamente para desarrollo y pruebas.")
    url = urlsplit(settings.ollama_base_url)
    if (url.scheme != "http" or url.hostname not in {"localhost", "127.0.0.1", "::1"}
            or url.username or url.password or url.query or url.fragment or url.path not in {"", "/"}):
        raise ValueError("OLLAMA_BASE_URL debe apuntar al servidor HTTP de Ollama en esta misma máquina.")
    if not settings.ollama_model.strip():
        raise ValueError("Configura OLLAMA_MODEL con un modelo instalado localmente.")
    for model in (settings.ollama_model, settings.ollama_vision_model):
        name = model.strip().lower()
        if name.endswith(":cloud") or name.endswith("-cloud"):
            raise ValueError("El modo de desarrollo requiere modelos locales, no modelos cloud.")
    return settings.ollama_base_url.rstrip("/")

def create_client(settings: Settings | None = None):
    """Devuelve un cliente compatible con Messages; no envía información al crearlo."""
    from anthropic import Anthropic
    s = settings or get_settings()
    if s.llm_provider == "ollama":
        return Anthropic(api_key="ollama", base_url=_validate_local(s), timeout=180.0, max_retries=0)
    if not s.anthropic_api_key.strip():
        raise ValueError("ANTHROPIC_API_KEY no está configurada. Usa el modo local para pruebas sin API.")
    return Anthropic(api_key=s.anthropic_api_key)

def model_for(role: Role, settings: Settings | None = None) -> str:
    """Mantiene exactamente los modelos existentes de Anthropic por rol."""
    s = settings or get_settings()
    if s.llm_provider == "ollama":
        _validate_local(s)
        if role == "vision":
            if not s.ollama_vision_model.strip():
                raise ValueError("Configura un modelo local compatible con imágenes en OLLAMA_VISION_MODEL.")
            return s.ollama_vision_model.strip()
        return s.ollama_model.strip()
    return {
        "triage": s.model_haiku,
        "vision": s.model_haiku,
        "specialist": s.model_agents,
        "auditor": s.model_auditor,
    }[role]
