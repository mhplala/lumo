"""Pydantic models — mirrors lumo-app/src/api/types.ts."""
from __future__ import annotations

from typing import List, Optional, Literal, Dict, Any
from pydantic import BaseModel, Field


class ProjectModel(BaseModel):
    id: str
    title: str
    source: str
    url: str
    duration: int
    fps: int
    sizeMB: float
    captured: str
    model: Dict[str, str]
    energy: Literal['low', 'medium', 'high']
    thumbs: List[str]
    productPicked: str


class ProjectCard(BaseModel):
    id: str
    title: str
    cover: str
    status: Literal['ready', 'eval', 'capture', 'analyze', 'draft']
    progress: Optional[float] = None
    score: Optional[float] = None
    duration: Optional[int] = None
    createdAt: str
    versions: int
    kind: Literal['带货', '娱乐', '内容']


class ASRSentence(BaseModel):
    t: float
    d: float
    text: str
    sel: bool = False
    role: Optional[str] = None


class VisionFrame(BaseModel):
    t: int
    tag: str
    desc: str


class StructureSegment(BaseModel):
    from_: int = Field(..., alias='from')
    to: int
    type: Literal['intro', 'product', 'pricing', 'interaction', 'other']
    desc: str

    model_config = {'populate_by_name': True}


class StructureProduct(BaseModel):
    name: str
    from_: int = Field(..., alias='from')
    to: int
    price: str
    specs: List[str]
    best: str
    color: Literal['ok', 'warn', 'info']
    pick: Optional[bool] = None

    model_config = {'populate_by_name': True}


class Structure(BaseModel):
    story: str
    products: List[StructureProduct]
    segments: List[StructureSegment]
    recommendation: str


class Clip(BaseModel):
    id: str
    role: str
    start: float
    end: float
    hook: str
    score: float
    sentences: List[int]


class EvalAction(BaseModel):
    kind: str
    target: str
    reason: str
    suggest: str


class EvalReport(BaseModel):
    round: int
    overall: float
    scores: Dict[str, float]
    strengths: List[str]
    weaknesses: List[str]
    actions: List[EvalAction]
    verdict: str
    oneLine: str


class Version(BaseModel):
    v: str
    label: str
    duration: int
    score: float
    notes: str
    date: str
    cover: str


class PipelineStep(BaseModel):
    id: str
    label: str
    desc: str
    status: Literal['done', 'run', 'queue']
    pct: float
    time: Optional[str] = None


class QueueRow(BaseModel):
    name: str
    stage: str
    pct: float
    time: str
    model: str
    status: Literal['run', 'done', 'queue', 'err']


class CaptureRequest(BaseModel):
    url: str
    duration_sec: int = 1800


class RenderRequest(BaseModel):
    project_id: str
    clips: List[Clip]


class HarnessRequest(BaseModel):
    project_id: str


class AnalysisRequest(BaseModel):
    project_id: str


class ApplyActionsRequest(BaseModel):
    project_id: str
    action_ids: List[int]


class TaskCreated(BaseModel):
    task_id: str
    project_id: Optional[str] = None


class ProgressEvent(BaseModel):
    task_id: str
    kind: str
    phase: str
    pct: float
    log: Optional[str] = None
    eta: Optional[str] = None
    done: bool = False


class PackagingConfig(BaseModel):
    subtitle: dict = {'font': 'Hiragino W6', 'size': 32, 'bg': 'dark', 'accent': True}
    hook: dict = {'enabled': False, 'price': '', 'prefix': '', 'duration': '2.5s', 'animation': 'Bounce'}
    cta: dict = {'enabled': False, 'style': 'red', 'text': '', 'breath': '脉冲'}
    brand: dict = {'text': '', 'watermark': ''}
    transition: dict = {'kind': 'flash', 'count': 6, 'ms': 120}
    bgm: dict = {'mode': 'numpy', 'style': 'Amapiano', 'bpm': 110, 'volume': 35, 'keepOrig': True}


class HealthResponse(BaseModel):
    ok: bool = True
    version: str = '0.1.0'
    repo_root: str
    python: str
    ffmpeg: bool
    ollama: bool
    dashscope: bool


class LumoConfig(BaseModel):
    # Gate the frames + vision stages. Off by default — no local multimodal
    # model is wired yet, and the legacy pipeline preserved stale
    # frame_description rows which misled the UI.
    vision_enabled: bool = False
    # Where to run the narrative-selection LLM:
    #   'local' — Ollama (LUMO_SELECT_MODEL, default qwen3.5:0.8b)
    #   'cloud' — OpenAI-compatible API (DashScope; needs dashscope_api_key)
    select_provider: Literal['local', 'cloud'] = 'local'
    # DashScope API key. Empty string means "fall back to DASHSCOPE_API_KEY
    # env var" — useful for users who'd rather keep secrets in .env.
    dashscope_api_key: str = ''
