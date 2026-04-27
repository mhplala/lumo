"""Long-running task endpoints — spawn pipeline work, return task_id, client polls /ws/progress."""
from __future__ import annotations

from fastapi import APIRouter

from ..models import (
    CaptureRequest, AnalysisRequest, RenderRequest, HarnessRequest,
    ApplyActionsRequest, TaskCreated,
)
from ..tasks import registry, Task
from ..state import workspace

from pipeline_adapters.capture import run_capture
from pipeline_adapters.transcribe import run_asr
from pipeline_adapters.flower import build_props, run_render
from pipeline_adapters.auto_select import run_auto_select
from .config import load_config

router = APIRouter()


@router.post('/tasks/capture', response_model=TaskCreated)
async def start_capture(req: CaptureRequest) -> dict:
    async def _run(t: Task):
        await t.emit('starting', 0.02, log=f'capture {req.url}')
        rc = await run_capture(
            req.url, req.duration_sec,
            lambda s, pct: t.emit('capture', pct, log=s),
            on_proc=t.set_proc,
        )
        await t.emit('finished', 1.0, log=f'exit={rc}', done=True)
        return rc

    task = registry.spawn('capture', _run)
    return {'task_id': task.id, 'project_id': 'main'}


@router.post('/tasks/analyze', response_model=TaskCreated)
async def start_analyze(req: AnalysisRequest) -> dict:
    import asyncio as _asyncio
    from ..state import REPO_ROOT

    video = workspace.file('live_room_video.mp4')
    if not video:
        async def _nope(t: Task):
            await t.emit('error', 0, log='live_room_video.mp4 not found; upload or capture first', done=True)
            return 1
        task = registry.spawn('analyze', _nope)
        return {'task_id': task.id}

    async def _run(t: Task):
        audio = REPO_ROOT / 'audio.wav'
        # Extract audio from the video if missing or older than the video —
        # uploads replace the video without touching audio.wav.
        video_mt = video.stat().st_mtime
        audio_stale = (not audio.exists()) or audio.stat().st_mtime < video_mt
        if audio_stale:
            await t.emit('ffmpeg', 0.02, log='extracting audio.wav from video')
            proc = await _asyncio.create_subprocess_exec(
                'ffmpeg', '-y', '-i', str(video),
                '-vn', '-ac', '1', '-ar', '16000', '-c:a', 'pcm_s16le',
                str(audio),
                stdout=_asyncio.subprocess.DEVNULL, stderr=_asyncio.subprocess.PIPE,
                cwd=str(REPO_ROOT),
            )
            t.set_proc(proc)
            rc = await proc.wait()
            if rc != 0:
                err = (await proc.stderr.read()).decode(errors='ignore')[-400:] if proc.stderr else ''
                await t.emit('error', 1.0, log=f'ffmpeg exit={rc} {err}', done=True)
                return rc
            await t.emit('ffmpeg', 0.10, log=f'audio.wav ready ({audio.stat().st_size // 1024} KiB)')

        await t.emit('asr', 0.12, log='starting asr')
        cfg = load_config()
        rc = await run_asr(
            audio,
            lambda s, pct: t.emit('asr', pct, log=s),
            on_proc=t.set_proc,
            is_cancelled=lambda: t.cancelled,
            preserve_vision=cfg.vision_enabled,
        )
        if rc != 0 or t.cancelled:
            await t.emit('finished', 1.0, log=f'asr exit={rc}', done=True)
            return rc

        # ASR alone leaves the UI with no clips/structure, so the "分析" step
        # appears to stall. Chain the text-first narrative selection here so
        # a single analyze task takes the upload all the way to editor_clips.
        # auto_select itself has MIN_SECONDS / MAX_SECONDS guards, so short
        # transcripts will just surface a warning rather than hard-fail.
        await t.emit('select', 0.90, log='LLM narrative selection')
        try:
            result = await run_auto_select(
                lambda s, pct: t.emit('select', 0.90 + pct * 0.08, log=s),
                provider=cfg.select_provider,
            )
            await t.emit('finished', 1.0,
                         log=f'done — {result.get("clips")} clips, {result.get("total_sec", 0):.1f}s',
                         done=True)
        except Exception as e:
            # ASR still succeeded; surface the select failure but don't fail
            # the whole task — user can retry /tasks/auto-select separately.
            await t.emit('finished', 1.0,
                         log=f'asr ok but auto-select failed: {e}',
                         done=True)
        return rc

    task = registry.spawn('analyze', _run)
    return {'task_id': task.id}


@router.post('/tasks/render', response_model=TaskCreated)
async def start_render(req: RenderRequest) -> dict:
    if not req.clips:
        from fastapi import HTTPException
        # Reject here instead of writing an empty editor_clips.json — an empty
        # file would cause generate_props.py to fail loudly anyway, but that
        # happens inside a subprocess and is worse UX than a 400.
        raise HTTPException(status_code=400, detail='clips is empty; nothing to render')

    async def _run(t: Task):
        await t.emit('props', 0.05, log='building props.json')
        await build_props([c.model_dump() for c in req.clips])
        await t.emit('remotion', 0.2, log='invoking render_flower.sh')
        rc = await run_render(
            lambda s, pct: t.emit('remotion', pct, log=s),
            on_proc=t.set_proc,
        )
        await t.emit('finished', 1.0, log=f'exit={rc}', done=True)
        return rc

    task = registry.spawn('render', _run)
    return {'task_id': task.id}


@router.post('/tasks/harness', response_model=TaskCreated)
async def start_harness(req: HarnessRequest) -> dict:
    import asyncio

    async def _run(t: Task):
        import sys
        script = workspace.root / 'harness.py'
        if not script.exists():
            await t.emit('error', 0, log='harness.py not found', done=True)
            return 1
        proc = await asyncio.create_subprocess_exec(
            sys.executable, str(script),
            stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.STDOUT,
            cwd=str(workspace.root),
        )
        t.set_proc(proc)
        assert proc.stdout is not None
        pct = 0.05
        async for line in proc.stdout:
            s = line.decode(errors='ignore').rstrip()
            pct = min(0.98, pct + 0.003)
            await t.emit('harness', pct, log=s)
        rc = await proc.wait()
        await t.emit('finished', 1.0, log=f'exit={rc}', done=True)
        return rc

    task = registry.spawn('harness', _run)
    return {'task_id': task.id}


@router.post('/tasks/auto-select', response_model=TaskCreated)
async def start_auto_select(req: AnalysisRequest) -> dict:
    async def _run(t: Task):
        await t.emit('auto-select', 0.02, log='starting LLM narrative selection')
        cfg = load_config()
        try:
            result = await run_auto_select(
                lambda s, pct: t.emit('auto-select', pct, log=s),
                provider=cfg.select_provider,
            )
            await t.emit('finished', 1.0, log=f"ok: {result}", done=True)
            return 0
        except Exception as e:
            await t.emit('error', 0, log=f'auto-select failed: {e}', done=True)
            return 1

    task = registry.spawn('auto-select', _run)
    return {'task_id': task.id, 'project_id': req.project_id}


@router.post('/tasks/apply', response_model=TaskCreated)
async def start_apply(req: ApplyActionsRequest) -> dict:
    async def _run(t: Task):
        await t.emit('apply', 0.2, log=f'applying actions {req.action_ids}')
        # placeholder: re-run harness once to produce a new version
        await t.emit('finished', 1.0, log='done', done=True)
        return 0

    task = registry.spawn('apply', _run)
    return {'task_id': task.id}
