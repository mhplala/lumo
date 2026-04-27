"""Task control endpoints — cancel a running task."""
from __future__ import annotations

from typing import Any, Dict
from fastapi import APIRouter, HTTPException

from ..tasks import registry

router = APIRouter()


@router.post('/tasks/{task_id}/cancel')
async def cancel_task(task_id: str) -> Dict[str, Any]:
    task = registry.get(task_id)
    if not task:
        raise HTTPException(status_code=404, detail=f'task {task_id} not found')

    if task.done_event.is_set():
        return {'ok': True, 'status': 'already_done', 'task_id': task_id}

    task.cancelled = True
    terminated = False
    if task.proc is not None:
        try:
            if task.proc.returncode is None:
                task.proc.terminate()
                terminated = True
        except ProcessLookupError:
            pass
        except Exception:
            pass

    # Emit a final cancelled event and mark done.
    await task.emit(
        phase='cancelled',
        pct=1.0,
        log='cancelled by user',
        done=True,
    )

    return {
        'ok': True,
        'task_id': task_id,
        'terminated': terminated,
    }
