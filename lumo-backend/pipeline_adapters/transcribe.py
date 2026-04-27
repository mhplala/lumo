"""ASR adapter — thin wrapper that delegates to the in-process Whisper runner."""
from __future__ import annotations

import asyncio
from pathlib import Path
from typing import Awaitable, Callable, Optional

from .whisper_asr import run_whisper


OnLog = Callable[[str, float], Awaitable[None]]
OnProc = Callable[[asyncio.subprocess.Process], None]
IsCancelled = Callable[[], bool]


async def run_asr(
    audio_path: Path,
    on_log: OnLog,
    on_proc: Optional[OnProc] = None,
    is_cancelled: Optional[IsCancelled] = None,
    preserve_vision: bool = False,
) -> int:
    # Whisper runs in-process; on_proc is accepted for signature parity but unused.
    return await run_whisper(
        audio_path, on_log,
        is_cancelled=is_cancelled,
        preserve_vision=preserve_vision,
    )
