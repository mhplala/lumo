"""Whisper ASR adapter (local via faster-whisper).

Runs Whisper in-process and yields per-segment progress events. Writes the same
transcript.jsonl shape that the rest of the pipeline expects (time_sec, time_str,
asr_text), so downstream steps (analyze_screen_v2.py, harness.py, generate_props.py)
can read it without any changes.
"""
from __future__ import annotations

import asyncio
import json
import math
from pathlib import Path
from typing import Awaitable, Callable, Optional

from . import _sys_path  # noqa: F401
from app.state import REPO_ROOT


OnLog = Callable[[str, float], Awaitable[None]]
IsCancelled = Callable[[], bool]


class _Cancelled(Exception):
    """Raised from inside the blocking segment loop when the task is cancelled."""
    pass


def _fmt_time(sec: float) -> str:
    m = int(sec // 60); s = int(sec % 60)
    return f'{m:02d}:{s:02d}'


async def run_whisper(
    audio_path: Path,
    on_log: OnLog,
    model_size: str = 'small',
    language: Optional[str] = None,
    output_path: Optional[Path] = None,
    is_cancelled: Optional[IsCancelled] = None,
    preserve_vision: bool = False,
) -> int:
    """Transcribe audio via faster-whisper. Returns exit code (0 = ok)."""
    try:
        from faster_whisper import WhisperModel  # type: ignore
    except ImportError:
        await on_log('faster-whisper not installed', 0.0)
        return 2

    out = output_path or (REPO_ROOT / 'transcript.jsonl')
    await on_log(f'loading whisper {model_size} (cpu int8)', 0.05)

    loop = asyncio.get_event_loop()

    def _load() -> 'WhisperModel':
        return WhisperModel(model_size, device='cpu', compute_type='int8')

    model = await loop.run_in_executor(None, _load)
    await on_log('model loaded, transcribing', 0.12)

    def _transcribe():
        return model.transcribe(
            str(audio_path),
            language=language,
            beam_size=5,
            vad_filter=True,
            word_timestamps=False,
        )

    segments, info = await loop.run_in_executor(None, _transcribe)
    total = max(info.duration, 1.0)
    await on_log(f'duration={total:.1f}s lang={info.language}', 0.15)

    # Merge per-second, matching the existing transcript.jsonl schema
    per_sec: dict[int, str] = {}

    def _pump_segments():
        collected = []
        for seg in segments:
            if is_cancelled and is_cancelled():
                raise _Cancelled()
            collected.append(seg)
            # group each segment text onto every whole second it spans
            start = int(math.floor(seg.start))
            end = int(math.ceil(seg.end))
            for t in range(start, end + 1):
                prev = per_sec.get(t, '')
                per_sec[t] = (prev + seg.text) if prev else seg.text.strip()
        return collected

    try:
        segs = await loop.run_in_executor(None, _pump_segments)
    except _Cancelled:
        await on_log('cancelled during transcription', 1.0)
        return 130
    await on_log(f'{len(segs)} segments', 0.88)

    # Preserve frame_description only when vision is explicitly enabled.
    # Otherwise a new video would inherit stale per-second descriptions from
    # a previous run, since rows are keyed by time_sec.
    existing: dict[int, dict] = {}
    if preserve_vision and out.exists():
        for line in out.read_text(encoding='utf-8').splitlines():
            line = line.strip()
            if not line:
                continue
            try:
                row = json.loads(line)
                t = int(row.get('time_sec', -1))
                if t >= 0 and row.get('frame_description'):
                    existing[t] = {'frame_description': row['frame_description']}
            except Exception:
                pass

    with out.open('w', encoding='utf-8') as f:
        times = sorted(set(per_sec) | set(existing))
        for t in times:
            row: dict = {}
            if preserve_vision and t in existing:
                row.update(existing[t])
            row.update({
                'time_sec': t,
                'time_str': _fmt_time(t),
                'asr_text': per_sec.get(t, '').strip(),
            })
            f.write(json.dumps(row, ensure_ascii=False) + '\n')

    await on_log(f'wrote {out}', 1.0)
    return 0
