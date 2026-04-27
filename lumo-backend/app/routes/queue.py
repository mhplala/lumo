from typing import List, Dict, Any
from fastapi import APIRouter

from ..models import QueueRow
from ..state import workspace

router = APIRouter()


@router.get('/queue', response_model=List[QueueRow])
def list_queue() -> List[Dict[str, Any]]:
    # For first version: synthesize a queue view from known artifacts.
    exists = workspace.exists
    rows: List[Dict[str, Any]] = []

    def add(name: str, stage: str, pct: float, time: str, model: str, status: str) -> None:
        rows.append({'name': name, 'stage': stage, 'pct': pct, 'time': time, 'model': model, 'status': status})

    project_name = workspace.root.name
    if exists('live_room_video.mp4'):
        add(project_name, '采集', 1.0, '', 'Playwright', 'done')
    if exists('transcript.jsonl'):
        add(project_name, 'ASR / 视觉', 1.0, '', 'Whisper + Qwen3.5', 'done')
    if exists('highlights.json'):
        add(project_name, '结构理解', 1.0, '', 'Qwen-Omni', 'done')
    if exists('output_flower.mp4') or exists('highlight_final.mp4'):
        add(project_name, '剪辑 / 渲染', 1.0, '', 'Remotion + Pillow', 'done')
    if exists('eval_final.json'):
        add(project_name, '评测', 1.0, '', 'Qwen-Omni', 'done')
    if not rows:
        add(project_name, '等待输入', 0.0, '—', '—', 'queue')
    return rows
