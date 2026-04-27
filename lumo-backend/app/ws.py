from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from .tasks import registry


router = APIRouter()


@router.websocket('/ws/progress')
async def progress(ws: WebSocket) -> None:
    await ws.accept()
    task_id = ws.query_params.get('task') or ''
    try:
        async for ev in registry.stream(task_id):
            await ws.send_json(ev)
    except WebSocketDisconnect:
        return
    except Exception:
        return
