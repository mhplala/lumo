"""Packaging config endpoints — read/write packaging.json at the repo root."""
from __future__ import annotations

import json
from typing import Any, Dict
from fastapi import APIRouter

from ..models import PackagingConfig
from ..state import REPO_ROOT

router = APIRouter()


def _path() -> 'object':
    return REPO_ROOT / 'packaging.json'


@router.get('/projects/{project_id}/packaging', response_model=PackagingConfig)
def get_packaging(project_id: str) -> Dict[str, Any]:
    p = _path()
    if p.exists():
        try:
            data = json.loads(p.read_text(encoding='utf-8'))
            if isinstance(data, dict):
                # Merge with defaults so missing keys are filled in.
                defaults = PackagingConfig().model_dump()
                for k, v in data.items():
                    if k in defaults and isinstance(defaults[k], dict) and isinstance(v, dict):
                        defaults[k].update(v)
                    else:
                        defaults[k] = v
                return defaults
        except Exception:
            pass
    return PackagingConfig().model_dump()


@router.post('/projects/{project_id}/packaging')
def save_packaging(project_id: str, cfg: PackagingConfig) -> Dict[str, Any]:
    p = _path()
    p.write_text(json.dumps(cfg.model_dump(), ensure_ascii=False, indent=2), encoding='utf-8')
    return {'ok': True}
