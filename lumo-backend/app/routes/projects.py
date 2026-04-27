"""Project read endpoints — serve artifacts from the repo root."""
from __future__ import annotations

import json
from typing import List, Any, Dict
from fastapi import APIRouter, Body

from ..state import workspace, REPO_ROOT
from ..models import (
    ProjectCard, ProjectModel, ASRSentence, VisionFrame, Structure,
    Clip, EvalReport, Version, PipelineStep,
)
from .config import load_config

router = APIRouter()


@router.get('/projects', response_model=List[ProjectCard])
def list_projects() -> List[Dict[str, Any]]:
    return [
        {
            'id': p.id, 'title': p.title, 'cover': p.cover, 'status': p.status,
            'progress': p.progress, 'score': p.score, 'duration': p.duration,
            'createdAt': p.createdAt, 'versions': p.versions, 'kind': p.kind,
        }
        for p in workspace.list_projects()
    ]


@router.get('/projects/{project_id}', response_model=ProjectModel)
def get_project(project_id: str) -> Dict[str, Any]:
    frames_dir = workspace.root / 'frames'
    video = workspace.file('live_room_video.mp4')
    thumbs: List[str] = []
    # Only surface thumbs if frames/ is fresher than the video — otherwise they
    # come from a previous upload and would mislead the UI.
    if frames_dir.exists() and (not video or frames_dir.stat().st_mtime >= video.stat().st_mtime):
        names = sorted(p.name for p in frames_dir.glob('frame_*.jpg'))
        if names:
            step = max(1, len(names) // 5)
            thumbs = [f'/frames/{n}' for n in names[::step][:5]]

    duration = 0
    if video:
        import subprocess
        try:
            out = subprocess.run(
                ['ffprobe', '-v', 'error', '-show_entries', 'format=duration',
                 '-of', 'default=nw=1:nk=1', str(video)],
                capture_output=True, text=True, timeout=5,
            )
            duration = int(float(out.stdout.strip() or 0))
        except Exception:
            pass

    size_mb = 0.0
    if video:
        try:
            size_mb = round(video.stat().st_size / 1_000_000, 1)
        except Exception:
            pass

    captured = ''
    if video:
        import time
        captured = time.strftime('%Y-%m-%d %H:%M', time.localtime(video.stat().st_mtime))

    return {
        'id': project_id,
        'title': workspace.root.name,
        'source': 'local',
        'url': '',
        'duration': duration,
        'fps': 30,
        'sizeMB': size_mb,
        'captured': captured,
        'model': {'asr': 'Whisper small', 'vision': 'Qwen3.5:0.8b', 'omni': 'Qwen3-Omni-Flash'},
        'energy': 'medium',
        'thumbs': thumbs,
        'productPicked': '',
    }


@router.get('/projects/{project_id}/asr', response_model=List[ASRSentence])
def get_asr(project_id: str) -> List[Dict[str, Any]]:
    data = workspace.load_jsonl('transcript.jsonl')
    if not data:
        return []
    # Transform per-sec records into sentence-ish objects (very coarse for now).
    out: List[Dict[str, Any]] = []
    for row in data:
        if row.get('asr_text'):
            out.append({
                't': float(row.get('time_sec', 0)),
                'd': 1.0,
                'text': row['asr_text'],
                'sel': False,
                'role': None,
            })
    return out


@router.get('/projects/{project_id}/vision', response_model=List[VisionFrame])
def get_vision(project_id: str) -> List[Dict[str, Any]]:
    if not load_config().vision_enabled:
        return []
    data = workspace.load_jsonl('transcript.jsonl')
    out: List[Dict[str, Any]] = []
    for row in data:
        if row.get('frame_description'):
            out.append({
                't': int(row.get('time_sec', 0)),
                'tag': '',
                'desc': row['frame_description'],
            })
    return out


@router.get('/projects/{project_id}/structure', response_model=Structure)
def get_structure(project_id: str) -> Dict[str, Any]:
    data = workspace.load_json('structure.json')
    if isinstance(data, dict):
        return data
    # Fallback minimal shell
    return {
        'story': '',
        'products': [],
        'segments': [],
        'recommendation': '',
    }


@router.get('/projects/{project_id}/clips', response_model=List[Clip])
def get_clips(project_id: str) -> List[Dict[str, Any]]:
    # Prefer user-saved editor clips if present.
    saved = workspace.load_json('editor_clips.json')
    if isinstance(saved, list):
        return saved
    if isinstance(saved, dict) and isinstance(saved.get('clips'), list):
        return saved['clips']

    data = workspace.load_json('highlights.json')
    if isinstance(data, dict) and isinstance(data.get('highlights'), list):
        out = []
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
    return []


@router.post('/projects/{project_id}/clips')
def save_clips(project_id: str, payload: Dict[str, Any] = Body(...)) -> Dict[str, Any]:
    clips = payload.get('clips', [])
    if not isinstance(clips, list):
        clips = []
    out = REPO_ROOT / 'editor_clips.json'
    out.write_text(json.dumps(clips, ensure_ascii=False, indent=2), encoding='utf-8')
    return {'ok': True, 'count': len(clips)}


@router.get('/projects/{project_id}/versions', response_model=List[Version])
def get_versions(project_id: str) -> List[Dict[str, Any]]:
    out = []
    for i in range(1, 10):
        p = workspace.file(f'highlight_v{i}.mp4')
        e = workspace.load_json(f'eval_v{i}.json')
        if not p:
            continue
        scores = (e or {}).get('scores', {}) if isinstance(e, dict) else {}
        overall = scores.get('overall') if scores else (e or {}).get('overall', 0)
        out.append({
            'v': f'v{i}',
            'label': f'v{i}',
            'duration': 0,
            'score': float(overall or 0),
            'notes': (e or {}).get('one_line', '') if isinstance(e, dict) else '',
            'date': '',
            'cover': '/assets/frame_600.jpg',
        })
    return out


@router.get('/projects/{project_id}/eval', response_model=EvalReport)
def get_eval(project_id: str) -> Dict[str, Any]:
    for name in ('eval_final.json', 'eval_v3.json', 'eval_v2.json', 'eval_v1.json'):
        data = workspace.load_json(name)
        if isinstance(data, dict):
            return {
                'round': int(data.get('round', 1)),
                'overall': float(data.get('scores', {}).get('overall', 0) or data.get('overall', 0)),
                'scores': data.get('scores', {}),
                'strengths': data.get('strengths', []),
                'weaknesses': data.get('weaknesses', []),
                'actions': data.get('actions', []),
                'verdict': data.get('verdict', 'needs_work'),
                'oneLine': data.get('one_line', ''),
            }
    return {
        'round': 0, 'overall': 0, 'scores': {},
        'strengths': [], 'weaknesses': [], 'actions': [],
        'verdict': 'needs_work', 'oneLine': '',
    }


@router.get('/projects/{project_id}/pipeline', response_model=List[PipelineStep])
def get_pipeline(project_id: str) -> List[Dict[str, Any]]:
    """A stage is 'done' only if its output is fresher than the video it derives
    from. Touching live_room_video.mp4 invalidates everything downstream —
    previously all stages lit up green just because stale artifacts existed.
    """
    root = workspace.root
    def mtime(p) -> float:
        try: return p.stat().st_mtime
        except Exception: return 0.0

    video = root / 'live_room_video.mp4'
    video_mt = mtime(video) if video.exists() else 0.0

    audio = root / 'audio.wav'
    frames_dir = root / 'frames'
    transcript = root / 'transcript.jsonl'
    highlights = root / 'highlights.json'
    final_mp4 = root / 'highlight_final.mp4'
    flower_mp4 = root / 'output_flower.mp4'
    eval_final = root / 'eval_final.json'

    # Final render is whichever of the two variants is newer.
    render_out = max((p for p in (final_mp4, flower_mp4) if p.exists()),
                    key=mtime, default=final_mp4)

    # A stage is fresh only if it (a) exists and (b) is newer than ALL upstream
    # inputs, transitively. If any upstream is stale, everything downstream is
    # stale too — otherwise a chain of equally-old artifacts would appear
    # mutually fresh (the bug we shipped first).
    def fresh(out_path, *upstream_mts: float) -> bool:
        if not out_path.exists():
            return False
        return all(mt > 0 and mtime(out_path) >= mt for mt in upstream_mts)

    vision_on = load_config().vision_enabled

    capture_fresh = video.exists()
    audio_fresh = fresh(audio, video_mt)
    frames_fresh = fresh(frames_dir, video_mt)
    asr_fresh = fresh(transcript, video_mt) and audio_fresh
    vision_fresh = fresh(transcript, video_mt) and frames_fresh
    # When vision is off, upstream of struct is just asr.
    upstream_of_struct_ok = (asr_fresh and vision_fresh) if vision_on else asr_fresh
    struct_fresh = fresh(highlights, video_mt) and upstream_of_struct_ok
    render_fresh = fresh(render_out, video_mt) and struct_fresh
    eval_fresh = fresh(eval_final, video_mt) and render_fresh

    def mk(idx: str, label: str, desc: str, ok: bool) -> Dict[str, Any]:
        return {'id': idx, 'label': label, 'desc': desc,
                'status': 'done' if ok else 'queue',
                'pct': 1.0 if ok else 0.0}

    steps: List[Dict[str, Any]] = [
        mk('capture', '采集', 'Playwright · HLS', capture_fresh),
        mk('audio', '音频提取', 'ffmpeg', audio_fresh),
    ]
    if vision_on:
        steps.append(mk('frames', '帧提取', '1 fps', frames_fresh))
    steps.append(mk('asr', 'ASR', 'Whisper', asr_fresh))
    if vision_on:
        steps.append(mk('vision', '视觉', 'Qwen3.5', vision_fresh))
    steps.extend([
        mk('struct', '结构', 'LLM', struct_fresh),
        {'id': 'select', 'label': '选句', 'desc': 'text-first', 'status': 'queue', 'pct': 0},
        mk('render', '剪辑', 'ffmpeg', render_fresh),
        mk('eval', '评测', 'Qwen-Omni', eval_fresh),
    ])
    return steps
