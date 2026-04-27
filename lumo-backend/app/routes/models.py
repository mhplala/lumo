"""Model configuration endpoint — tells the UI which providers are available."""
from __future__ import annotations

import os
import shutil
from typing import Any, Dict, List
from fastapi import APIRouter

router = APIRouter()


def _ollama_models() -> List[str]:
    try:
        import urllib.request, json
        with urllib.request.urlopen('http://127.0.0.1:11434/api/tags', timeout=0.4) as r:
            data = json.loads(r.read().decode())
            return [m['name'] for m in data.get('models', [])]
    except Exception:
        return []


@router.get('/models')
def list_models() -> Dict[str, Any]:
    ollama = _ollama_models()
    return {
        'asr': [
            {
                'id': 'whisper-local',
                'label': 'Whisper small (本地)',
                'provider': 'faster-whisper',
                'ready': _has_module('faster_whisper'),
                'note': '首次使用会下载 ~250MB 模型到 ~/.cache/huggingface',
            },
            {
                'id': 'whisper-groq',
                'label': 'Whisper Large v3 (Groq)',
                'provider': 'groq',
                'ready': bool(os.getenv('GROQ_API_KEY')),
                'note': 'Groq Whisper API — 约 100x 于本地 CPU',
            },
            {
                'id': 'whisper-openai',
                'label': 'Whisper (OpenAI)',
                'provider': 'openai',
                'ready': bool(os.getenv('OPENAI_API_KEY')),
                'note': 'OpenAI audio/transcriptions',
            },
        ],
        'vision': [
            {
                'id': 'qwen-ollama',
                'label': 'Qwen 3.5 0.8B (Ollama 本地)',
                'provider': 'ollama',
                'ready': 'qwen3.5:0.8b' in ollama,
                'note': 'transcribe.py 使用此模型生成 frame_description',
            },
            {
                'id': 'qwen-vl-dashscope',
                'label': 'Qwen-VL (DashScope)',
                'provider': 'dashscope',
                'ready': bool(os.getenv('DASHSCOPE_API_KEY')),
                'note': '云端视觉描述，比本地 0.8B 更准',
            },
        ],
        'structure': [
            {
                'id': 'qwen-omni-dashscope',
                'label': 'Qwen3 Omni Flash (DashScope)',
                'provider': 'dashscope',
                'ready': bool(os.getenv('DASHSCOPE_API_KEY')),
                'note': 'analyze_screen_v2.py / harness.py 默认使用',
            },
            {
                'id': 'claude-anthropic',
                'label': 'Claude Sonnet 4.6 (Anthropic)',
                'provider': 'anthropic',
                'ready': bool(os.getenv('ANTHROPIC_API_KEY')),
                'note': '长文本理解 + 中文自然',
            },
        ],
        'eval': [
            {
                'id': 'qwen-omni-video',
                'label': 'Qwen3 Omni Flash Video (DashScope)',
                'provider': 'dashscope',
                'ready': bool(os.getenv('DASHSCOPE_API_KEY')),
                'note': 'harness.py 评测循环使用',
            },
        ],
        'tools': {
            'ffmpeg': shutil.which('ffmpeg') is not None,
            'ollama': bool(ollama),
            'ollama_models': ollama,
        },
    }


def _has_module(name: str) -> bool:
    import importlib.util
    return importlib.util.find_spec(name) is not None
