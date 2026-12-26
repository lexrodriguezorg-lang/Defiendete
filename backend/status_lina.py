"""Último diagnóstico técnico, sin datos del expediente."""
import os
from datetime import datetime
from pathlib import Path

def record(stage, **stats):
    dest=os.getenv("LINA_REPORT")
    if not dest: return
    fields={"scope":"Decisión inicial","orientation":"Cierre solicitado por Lina","review":"Contraste","validation_reason":"Último rechazo","result":"Resultado", "source":"Biblioteca", "source_count":"Fragmentos",
            "elapsed_ms":"Tiempo total en ms","first_visible_ms":"Primer bloque en ms",
            "backend_mib":"Memoria del servidor en MiB","model_vram_bytes":"VRAM del modelo en bytes",
            "output_tokens":"Tokens de salida"}
    try:
        entries=["Defiendete / Lina 17",datetime.now().isoformat(timespec="seconds"),stage]
        entries.extend(label+" = "+str(stats[k]) for k,label in fields.items() if k in stats)
        Path(dest).write_text("\n".join(entries)+"\n",encoding="utf-8-sig")
    except OSError:
        pass
