from __future__ import annotations

import sys
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .models import HealthResponse
from .state import workspace, REPO_ROOT
from .ws import router as ws_router
from .routes.projects import router as projects_router
from .routes.queue import router as queue_router
from .routes.tasks_api import router as tasks_router
from .routes.models import router as models_router
from .routes.packaging import router as packaging_router
from .routes.upload import router as upload_router
from .routes.versions import router as versions_router
from .routes.task_control import router as task_control_router
from .routes.config import router as config_router


app = FastAPI(title='Lumo backend', version='0.1.0')

# Dev-friendly CORS so Vite (1420) + Tauri (tauri://) can call us.
app.add_middleware(
    CORSMiddleware,
    allow_origins=['*'],
    allow_methods=['*'],
    allow_headers=['*'],
)

# Auto-load .env if present (no extra dependency)
def _load_dotenv() -> None:
    from pathlib import Path
    p = Path(__file__).resolve().parents[1] / '.env'
    if not p.exists():
        return
    import os
    for line in p.read_text().splitlines():
        line = line.strip()
        if not line or line.startswith('#') or '=' not in line:
            continue
        k, v = line.split('=', 1)
        k = k.strip(); v = v.strip().strip('"').strip("'")
        if k and v and k not in os.environ:
            os.environ[k] = v

_load_dotenv()

app.include_router(ws_router)
app.include_router(projects_router)
app.include_router(queue_router)
app.include_router(tasks_router)
app.include_router(models_router)
app.include_router(packaging_router)
app.include_router(upload_router)
app.include_router(versions_router)
app.include_router(task_control_router)
app.include_router(config_router)

# Serve frames/ as static files so the UI can show real thumbnails (/frames/frame_60.jpg)
from fastapi.staticfiles import StaticFiles  # noqa: E402
from .state import REPO_ROOT  # noqa: E402
_frames = REPO_ROOT / 'frames'
if _frames.exists():
    app.mount('/frames', StaticFiles(directory=str(_frames)), name='frames')


@app.get('/health', response_model=HealthResponse)
def health() -> HealthResponse:
    tools = workspace.tool_status()
    return HealthResponse(
        ok=True,
        version='0.1.0',
        repo_root=str(REPO_ROOT),
        python=f'{sys.version_info.major}.{sys.version_info.minor}.{sys.version_info.micro}',
        ffmpeg=tools['ffmpeg'],
        ollama=tools['ollama'],
        dashscope=tools['dashscope'],
    )
