"""Remotion render adapter — invokes render_flower.sh and streams stdout."""
from __future__ import annotations

import asyncio
import json
from pathlib import Path
from typing import Awaitable, Callable, Any, Dict, List, Optional

from . import _sys_path  # noqa: F401
from app.state import REPO_ROOT


OnLog = Callable[[str, float], Awaitable[None]]
OnProc = Callable[[asyncio.subprocess.Process], None]


async def build_props(clips: List[Dict[str, Any]]) -> Path:
    """Persist the user's clip selection so downstream scripts (generate_props.py
    AND render_flower.sh) see the same text-first data.

    We write editor_clips.json as the single source of truth. generate_props.py
    runs inside render_flower.sh and reads it; we don't need to invoke
    build_props here separately.
    """
    import os
    cwd = os.getcwd()
    try:
        os.chdir(REPO_ROOT)

        editor_clips = REPO_ROOT / 'editor_clips.json'
        editor_clips.write_text(
            json.dumps(clips, ensure_ascii=False, indent=2),
            encoding='utf-8',
        )
        return REPO_ROOT / 'props.json'
    finally:
        os.chdir(cwd)


async def run_render(on_log: OnLog, on_proc: Optional[OnProc] = None) -> int:
    script = REPO_ROOT / 'render_flower.sh'
    if not script.exists():
        await on_log(f'missing {script}', 0.0)
        return 1
    proc = await asyncio.create_subprocess_exec(
        'bash', str(script),
        stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.STDOUT,
        cwd=str(REPO_ROOT),
    )
    if on_proc:
        try:
            on_proc(proc)
        except Exception:
            pass
    pct = 0.0
    assert proc.stdout is not None
    async for line in proc.stdout:
        s = line.decode(errors='ignore').rstrip()
        pct = min(0.98, pct + 0.005)
        await on_log(s, pct)
    return await proc.wait()
