"""Capture adapter — runs grab_live_video.py as a subprocess."""
from __future__ import annotations

import asyncio
import sys
from typing import Awaitable, Callable, Optional

from . import _sys_path  # noqa: F401
from app.state import REPO_ROOT


OnLog = Callable[[str, float], Awaitable[None]]
OnProc = Callable[[asyncio.subprocess.Process], None]


async def run_capture(
    url: str,
    duration_sec: int,
    on_log: OnLog,
    on_proc: Optional[OnProc] = None,
) -> int:
    script = REPO_ROOT / 'grab_live_video.py'
    if not script.exists():
        await on_log(f'missing {script}', 0.0)
        return 1
    proc = await asyncio.create_subprocess_exec(
        sys.executable, str(script), url, str(duration_sec),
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
        pct = min(0.99, pct + 0.003)
        await on_log(s, pct)
    return await proc.wait()
