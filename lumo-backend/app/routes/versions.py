"""Version-scoped endpoints — delete artifacts, export SRT."""
from __future__ import annotations

import json
from typing import Any, Dict, List
from fastapi import APIRouter, HTTPException
from fastapi.responses import PlainTextResponse

from ..state import workspace, REPO_ROOT

router = APIRouter()


def _srt_time(sec: float) -> str:
    if sec < 0:
        sec = 0.0
    h = int(sec // 3600)
    m = int((sec % 3600) // 60)
    s = int(sec % 60)
    ms = int(round((sec - int(sec)) * 1000))
    if ms == 1000:
        ms = 0
        s += 1
    return f'{h:02d}:{m:02d}:{s:02d},{ms:03d}'


def _load_clips() -> List[Dict[str, Any]]:
    """Mirror /projects/{id}/clips logic: editor_clips.json first, then highlights.json."""
    saved = workspace.load_json('editor_clips.json')
    if isinstance(saved, list):
        return saved
    if isinstance(saved, dict) and isinstance(saved.get('clips'), list):
        return saved['clips']
    data = workspace.load_json('highlights.json')
    out: List[Dict[str, Any]] = []
    if isinstance(data, dict) and isinstance(data.get('highlights'), list):
        for i, h in enumerate(data['highlights']):
            start = float(h.get('start_sec', 0))
            dur = float(h.get('duration', 0))
            out.append({
                'id': f'c{i + 1}',
                'role': h.get('type', 'hook'),
                'start': start,
                'end': start + dur,
                'hook': h.get('hook', ''),
                'score': float(h.get('score', 0)),
                'sentences': [],
            })
    return out


@router.delete('/projects/{project_id}/versions/{v}')
def delete_version(project_id: str, v: str) -> Dict[str, Any]:
    if v == 'final':
        raise HTTPException(status_code=400, detail='refusing to delete the final version')

    removed: List[str] = []
    candidates = [
        REPO_ROOT / f'highlight_{v}.mp4',
        REPO_ROOT / f'eval_{v}.json',
    ]
    for p in candidates:
        if p.exists():
            try:
                p.unlink()
                removed.append(str(p))
            except Exception:
                pass

    if not removed:
        raise HTTPException(status_code=404, detail=f'no artifacts found for version {v}')

    return {'ok': True, 'removed': removed}


@router.get('/projects/{project_id}/versions/{v}/srt')
def export_srt(project_id: str, v: str) -> PlainTextResponse:
    transcript = workspace.load_jsonl('transcript.jsonl')
    clips = _load_clips()

    # Build one subtitle entry per ASR row inside any selected clip's range.
    entries: List[Dict[str, Any]] = []
    for clip in clips:
        try:
            start = float(clip.get('start', 0))
            end = float(clip.get('end', 0))
        except Exception:
            continue
        for row in transcript:
            text = (row.get('asr_text') or '').strip()
            if not text:
                continue
            t = float(row.get('t', row.get('time_sec', 0)))
            d = float(row.get('d', 1.0))
            if t >= start and t < end:
                entries.append({'t': t, 'd': d, 'text': text})

    # If no clips, fall back to whole transcript.
    if not clips:
        for row in transcript:
            text = (row.get('asr_text') or '').strip()
            if not text:
                continue
            t = float(row.get('t', row.get('time_sec', 0)))
            d = float(row.get('d', 1.0))
            entries.append({'t': t, 'd': d, 'text': text})

    # Dedupe consecutive identical (t, text) entries.
    seen = set()
    deduped: List[Dict[str, Any]] = []
    for e in entries:
        key = (round(e['t'], 3), e['text'])
        if key in seen:
            continue
        seen.add(key)
        deduped.append(e)

    deduped.sort(key=lambda x: x['t'])

    lines: List[str] = []
    for i, e in enumerate(deduped, start=1):
        start_t = e['t']
        end_t = e['t'] + max(e['d'], 0.5)
        lines.append(str(i))
        lines.append(f'{_srt_time(start_t)} --> {_srt_time(end_t)}')
        lines.append(e['text'])
        lines.append('')

    body = '\n'.join(lines) if lines else ''
    return PlainTextResponse(
        content=body,
        media_type='text/plain; charset=utf-8',
        headers={'Content-Disposition': f'attachment; filename=highlight_{v}.srt'},
    )
