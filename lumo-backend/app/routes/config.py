"""Workspace-level config — tiny JSON blob at the repo root.

Currently scoped to a single `vision_enabled` flag; kept as a structured model
so future flags land naturally.
"""
from __future__ import annotations

import json
from typing import Any, Dict
from fastapi import APIRouter

from ..models import LumoConfig
from ..state import REPO_ROOT

router = APIRouter()

CONFIG_PATH = REPO_ROOT / 'lumo_config.json'


def load_config() -> LumoConfig:
    if CONFIG_PATH.exists():
        try:
            raw = json.loads(CONFIG_PATH.read_text(encoding='utf-8'))
            if isinstance(raw, dict):
                return LumoConfig(**{**LumoConfig().model_dump(), **raw})
        except Exception:
            pass
    return LumoConfig()


@router.get('/config', response_model=LumoConfig)
def get_config() -> Dict[str, Any]:
    return load_config().model_dump()


@router.post('/config', response_model=LumoConfig)
def save_config(cfg: LumoConfig) -> Dict[str, Any]:
    CONFIG_PATH.write_text(
        json.dumps(cfg.model_dump(), ensure_ascii=False, indent=2),
        encoding='utf-8',
    )
    return cfg.model_dump()
