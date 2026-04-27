"""Auto-select clips via LLM (text-first flow).

Pipeline:
  transcript.jsonl (per-second ASR)
    → merge consecutive seconds into sentences (by punctuation + gap)
    → hand sentences to Qwen, ask for a coherent 35-45s narrative arc
    → write editor_clips.json using the returned sentence time ranges

The downstream generate_props.py + render_flower.sh both read editor_clips.json,
so this is the single automation entry point.
"""
from __future__ import annotations

import asyncio
import json
import os
import re
from pathlib import Path
from typing import Any, Awaitable, Callable, Dict, List, Optional

from . import _sys_path  # noqa: F401
from app.state import REPO_ROOT


OnLog = Callable[[str, float], Awaitable[None]]

CJK_END = re.compile(r"[。！？!?]")
TARGET_SECONDS = 40
MIN_SECONDS = 30
MAX_SECONDS = 55


def _load_transcript() -> List[Dict[str, Any]]:
    p = REPO_ROOT / "transcript.jsonl"
    if not p.exists():
        return []
    rows = []
    for line in p.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line:
            continue
        try:
            rows.append(json.loads(line))
        except Exception:
            pass
    return rows


def _merge_sentences(rows: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """Collapse per-second ASR rows into sentences.

    A sentence ends when:
      - the text ends in 。！？!? punctuation, OR
      - the next row has a time gap > 2 seconds, OR
      - accumulated text exceeds ~40 characters.

    Returns: [{t_start, t_end, text}, ...]
    """
    out: List[Dict[str, Any]] = []
    cur_text = ""
    cur_start: Optional[int] = None
    last_sec: Optional[int] = None

    def flush(end_sec: int) -> None:
        nonlocal cur_text, cur_start
        t = cur_text.strip()
        if cur_start is not None and t:
            out.append({"t_start": cur_start, "t_end": end_sec, "text": t})
        cur_text = ""
        cur_start = None

    for row in rows:
        txt = (row.get("asr_text") or "").strip()
        if not txt:
            continue
        sec = int(row.get("time_sec", 0))
        if cur_start is None:
            cur_start = sec
        elif last_sec is not None and sec - last_sec > 2:
            flush(last_sec + 1)
            cur_start = sec
        cur_text = (cur_text + txt).strip()
        last_sec = sec
        if CJK_END.search(txt[-2:]) or len(cur_text) > 40:
            flush(sec + 1)
    if cur_start is not None:
        flush((last_sec or cur_start) + 1)
    return out


OLLAMA_URL = os.getenv("OLLAMA_URL", "http://127.0.0.1:11434")
LOCAL_MODEL = os.getenv("LUMO_SELECT_MODEL", "qwen3.5:0.8b")
CLOUD_MODEL = os.getenv("LUMO_SELECT_CLOUD_MODEL", "qwen-plus")
CLOUD_BASE_URL = os.getenv(
    "LUMO_CLOUD_BASE_URL",
    "https://dashscope.aliyuncs.com/compatible-mode/v1",
)
# Trim down the candidate pool before prompting — a tiny local model can't
# reason over 1000+ sentences in one shot. We keep sentences that look
# substantive (length + CJK punctuation) to bias towards quotable lines.
MAX_CANDIDATES = int(os.getenv("LUMO_SELECT_MAX_CANDIDATES", "80"))


def _prefilter(sentences: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """Keep up to MAX_CANDIDATES sentences, preferring longer / punctuated ones.

    We keep the time-order of sentences so the LLM can still build a narrative;
    we just drop the filler shorts. For a 65-minute video with ~1000 sentences
    this brings the prompt under Ollama's usable context for a 0.8B model.
    """
    if len(sentences) <= MAX_CANDIDATES:
        return sentences
    scored = [
        (i, s, len((s.get("text") or "").strip()) + (2 if CJK_END.search((s.get("text") or "")[-2:]) else 0))
        for i, s in enumerate(sentences)
    ]
    scored.sort(key=lambda r: -r[2])
    keep_idx = {i for i, _, _ in scored[:MAX_CANDIDATES]}
    return [s for i, s in enumerate(sentences) if i in keep_idx]


SYSTEM_PROMPT = """你是抖音/TikTok 带货短视频剪辑师。根据下列直播转录（按句+时间戳），挑出能组成 35-50 秒通顺种草短视频的句子组。

严格要求：
1. 只能选原文句子，不能改写、润色或合并句子
2. 选出 4-10 个按时间顺序排列的句子；允许跨越时间跳跃（非连续），但每句子都是完整的原句
3. 总时长（每句 t_end - t_start 之和）必须在 35-50 秒之间
4. 必须包含以下结构之一或多个：开场钩子(hook) / 痛点(pain_point) / 参数(spec) / 演示(demo) / 社会证明(social) / 价格(price) / CTA(cta)
5. 为每句标注 role

输出 JSON 数组，格式：
[
  {"t_start": 291, "t_end": 299, "text": "原句...", "role": "hook"},
  ...
]
直接输出 JSON，不要其他解释。"""


def _build_user_prompt(sentences: List[Dict[str, Any]]) -> str:
    candidates = _prefilter(sentences)
    sents_for_prompt = [
        {"id": i, "t_start": s["t_start"], "t_end": s["t_end"], "text": s["text"]}
        for i, s in enumerate(candidates)
    ]
    return (
        f"转录共 {len(sents_for_prompt)} 句（已过滤）：\n\n"
        + json.dumps(sents_for_prompt, ensure_ascii=False, indent=1)
        + "\n\n请按规则挑选并输出 JSON 数组。"
    )


def _parse_llm_json(content: str, label: str) -> List[Dict[str, Any]]:
    content = (content or "").strip()
    if not content:
        raise RuntimeError(f"{label} returned empty content")
    content = re.sub(r"^```(?:json)?\s*", "", content)
    content = re.sub(r"\s*```$", "", content)
    data = json.loads(content)
    if isinstance(data, dict):
        for v in data.values():
            if isinstance(v, list):
                data = v
                break
    if not isinstance(data, list):
        raise ValueError(
            f"{label} returned non-list JSON (model too small?): {content[:300]}"
        )
    return data


def _select_with_local(sentences: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    import urllib.request
    import urllib.error

    user_prompt = _build_user_prompt(sentences)
    payload = json.dumps({
        "model": LOCAL_MODEL,
        "messages": [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": user_prompt},
        ],
        "stream": False,
        # qwen3.x reasons with an internal think block by default — that
        # balloons eval_count from ~30 to ~3000 tokens for this task and
        # blew past the 300s timeout. Turn thinking off; the picker doesn't
        # need chain-of-thought.
        "think": False,
        "options": {"temperature": 0.3},
    }).encode("utf-8")

    req = urllib.request.Request(
        f"{OLLAMA_URL}/api/chat",
        data=payload,
        headers={"Content-Type": "application/json"},
    )
    try:
        with urllib.request.urlopen(req, timeout=300) as resp:
            body = resp.read().decode("utf-8")
    except urllib.error.HTTPError as e:
        detail = e.read().decode("utf-8", errors="ignore")[:400]
        raise RuntimeError(f"Ollama HTTP {e.code}: {detail}")
    except urllib.error.URLError as e:
        raise RuntimeError(
            f"Ollama unreachable at {OLLAMA_URL} ({e.reason}). "
            f"Start it with `ollama serve` or set OLLAMA_URL.")

    obj = json.loads(body)
    return _parse_llm_json(obj.get("message", {}).get("content"), LOCAL_MODEL)


def _select_with_cloud(sentences: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    # Prefer the UI-saved key (lumo_config.json); fall back to env for users
    # who'd rather keep secrets in .env.
    api_key = ""
    try:
        from app.routes.config import load_config  # local import to avoid cycle
        api_key = (load_config().dashscope_api_key or "").strip()
    except Exception:
        pass
    if not api_key:
        api_key = os.getenv("DASHSCOPE_API_KEY", "").strip()
    if not api_key:
        raise RuntimeError(
            "云端选句已开启，但没有 API key。在 Settings 里粘贴 DashScope key，或在 lumo-backend/.env 设置 DASHSCOPE_API_KEY。"
        )
    try:
        from openai import OpenAI  # type: ignore
    except ImportError:
        raise RuntimeError("openai SDK 未安装。请 `pip install openai` 到 lumo-backend/.venv")

    client = OpenAI(api_key=api_key, base_url=CLOUD_BASE_URL)
    user_prompt = _build_user_prompt(sentences)
    resp = client.chat.completions.create(
        model=CLOUD_MODEL,
        messages=[
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": user_prompt},
        ],
        temperature=0.3,
    )
    return _parse_llm_json(resp.choices[0].message.content, CLOUD_MODEL)


def _to_editor_clips(picked: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """Map LLM-picked sentences to the editor_clips.json schema."""
    out = []
    for i, s in enumerate(picked):
        start = float(s["t_start"])
        end = float(s["t_end"])
        if end <= start:
            end = start + 1
        out.append({
            "id": f"c{i + 1}",
            "role": s.get("role") or "hook",
            "start": start,
            "end": end,
            "hook": (s.get("text") or "").strip()[:40],
            "score": 0,
            "sentences": [],
        })
    return out


async def run_auto_select(on_log: OnLog, provider: str = "local") -> Dict[str, Any]:
    await on_log("loading transcript", 0.05)
    rows = await asyncio.get_event_loop().run_in_executor(None, _load_transcript)
    if not rows:
        raise RuntimeError("transcript.jsonl missing or empty — run ASR first")

    await on_log(f"merging {len(rows)} per-second rows into sentences", 0.15)
    sentences = _merge_sentences(rows)
    if not sentences:
        raise RuntimeError("no sentences merged from transcript")
    await on_log(f"merged into {len(sentences)} sentences", 0.25)

    if provider == "cloud":
        await on_log(f"querying cloud {CLOUD_MODEL} for narrative arc", 0.35)
        picker = _select_with_cloud
    else:
        await on_log(f"querying {LOCAL_MODEL} via Ollama for narrative arc", 0.35)
        picker = _select_with_local
    picked = await asyncio.get_event_loop().run_in_executor(None, picker, sentences)
    total = sum((float(s["t_end"]) - float(s["t_start"])) for s in picked)
    await on_log(f"LLM picked {len(picked)} sentences, {total:.1f}s total", 0.85)

    if total < MIN_SECONDS - 10 or total > MAX_SECONDS + 15:
        await on_log(
            f"warning: total duration {total:.1f}s outside preferred {MIN_SECONDS}-{MAX_SECONDS}s — saving anyway",
            0.88,
        )

    clips = _to_editor_clips(picked)
    out = REPO_ROOT / "editor_clips.json"
    out.write_text(json.dumps(clips, ensure_ascii=False, indent=2), encoding="utf-8")
    await on_log(f"wrote {out} ({len(clips)} clips)", 1.0)
    return {"clips": len(clips), "total_sec": total, "path": str(out)}
