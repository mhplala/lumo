"""Lightweight task runner with per-task asyncio queues for progress streaming."""
from __future__ import annotations

import asyncio
import uuid
from typing import Any, AsyncGenerator, Awaitable, Callable, Dict, List, Optional


class Task:
    def __init__(self, task_id: str, kind: str) -> None:
        self.id = task_id
        self.kind = kind
        self.queue: asyncio.Queue[Dict[str, Any]] = asyncio.Queue()
        self.done_event = asyncio.Event()
        self.result: Any = None
        self.error: Optional[str] = None
        # Optional reference to the running subprocess (set by adapters via on_proc).
        self.proc: Optional[asyncio.subprocess.Process] = None
        self.cancelled: bool = False

    def set_proc(self, proc: asyncio.subprocess.Process) -> None:
        self.proc = proc

    async def emit(self, phase: str, pct: float, log: str = '', eta: str = '', done: bool = False) -> None:
        await self.queue.put({
            'task_id': self.id, 'kind': self.kind, 'phase': phase,
            'pct': pct, 'log': log, 'eta': eta, 'done': done,
        })
        if done:
            self.done_event.set()


class TaskRegistry:
    def __init__(self) -> None:
        self._tasks: Dict[str, Task] = {}

    def new_task(self, kind: str) -> Task:
        tid = uuid.uuid4().hex[:12]
        t = Task(tid, kind)
        self._tasks[tid] = t
        return t

    def get(self, task_id: str) -> Optional[Task]:
        return self._tasks.get(task_id)

    def spawn(
        self,
        kind: str,
        coro_factory: Callable[[Task], Awaitable[Any]],
    ) -> Task:
        t = self.new_task(kind)

        async def _runner() -> None:
            try:
                t.result = await coro_factory(t)
            except Exception as e:
                t.error = repr(e)
                await t.emit(phase='error', pct=0, log=str(e), done=True)
            else:
                if not t.done_event.is_set():
                    await t.emit(phase='done', pct=1.0, done=True)

        asyncio.create_task(_runner())
        return t

    async def stream(self, task_id: str) -> AsyncGenerator[Dict[str, Any], None]:
        t = self._tasks.get(task_id)
        if not t:
            yield {'task_id': task_id, 'kind': 'unknown', 'phase': 'missing', 'pct': 0, 'done': True}
            return
        while True:
            try:
                ev = await asyncio.wait_for(t.queue.get(), timeout=60)
            except asyncio.TimeoutError:
                if t.done_event.is_set():
                    return
                continue
            yield ev
            if ev.get('done'):
                return


registry = TaskRegistry()
