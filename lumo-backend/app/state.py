"""Workspace state — scans the repo root for existing artifacts, registers projects."""
from __future__ import annotations

import json
import os
import time
import shutil
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Dict, List, Optional


REPO_ROOT = Path(__file__).resolve().parents[2]


@dataclass
class WorkspaceProject:
    id: str
    title: str
    cover: str
    status: str
    progress: Optional[float] = None
    score: Optional[float] = None
    duration: Optional[int] = None
    createdAt: str = ''
    versions: int = 0
    kind: str = '带货'
    files: Dict[str, str] = field(default_factory=dict)


class Workspace:
    """Single-workspace (= repo root) state. First-version scope is one active project."""

    def __init__(self, root: Path = REPO_ROOT) -> None:
        self.root = root

    def exists(self, *names: str) -> bool:
        return all((self.root / n).exists() for n in names)

    def file(self, name: str) -> Optional[Path]:
        p = self.root / name
        return p if p.exists() else None

    def load_json(self, name: str) -> Optional[Any]:
        p = self.file(name)
        if not p:
            return None
        try:
            return json.loads(p.read_text(encoding='utf-8'))
        except Exception:
            return None

    def load_jsonl(self, name: str) -> List[Dict[str, Any]]:
        p = self.file(name)
        if not p:
            return []
        out: List[Dict[str, Any]] = []
        for line in p.read_text(encoding='utf-8').splitlines():
            line = line.strip()
            if not line:
                continue
            try:
                out.append(json.loads(line))
            except Exception:
                pass
        return out

    def list_projects(self) -> List[WorkspaceProject]:
        """Treat the repo root as one project derived from its artifacts."""
        projects: List[WorkspaceProject] = []
        # Default / main project
        main = self._probe_main_project()
        if main:
            projects.append(main)
        return projects

    def _probe_main_project(self) -> Optional[WorkspaceProject]:
        if not self.exists('highlights.json') and not self.exists('transcript.jsonl'):
            # Nothing to show for the main project yet
            return None
        # Status inference
        if self.exists('output_flower.mp4') or self.exists('highlight_final.mp4'):
            status = 'ready'
        elif self.exists('eval_v1.json'):
            status = 'eval'
        elif self.exists('transcript.jsonl'):
            status = 'analyze'
        elif self.exists('live_room_video.mp4'):
            status = 'capture'
        else:
            status = 'draft'

        # Duration from highlight_final if present
        duration = None
        p_final = self.file('highlight_final.mp4')
        if p_final:
            try:
                import subprocess
                out = subprocess.run(
                    ['ffprobe', '-v', 'error', '-show_entries', 'format=duration',
                     '-of', 'default=nw=1:nk=1', str(p_final)],
                    capture_output=True, text=True, timeout=5,
                )
                duration = int(float(out.stdout.strip() or 0))
            except Exception:
                duration = None

        versions = sum(
            1 for i in range(1, 10) if (self.root / f'eval_v{i}.json').exists()
        )

        score = None
        best = self.load_json('eval_final.json') or self.load_json(f'eval_v{max(versions, 1)}.json')
        if isinstance(best, dict):
            score = best.get('scores', {}).get('overall') or best.get('overall')

        cover = '/assets/frame_600.jpg'
        created = time.strftime('%m月%d日', time.localtime(self.root.stat().st_mtime))

        return WorkspaceProject(
            id='main',
            title=self.root.name,
            cover=cover,
            status=status,
            score=float(score) if score is not None else None,
            duration=duration,
            createdAt=created,
            versions=versions,
            kind='带货',
            files={},
        )

    def tool_status(self) -> Dict[str, bool]:
        return {
            'ffmpeg': shutil.which('ffmpeg') is not None,
            'ollama': self._ollama_alive(),
            'dashscope': bool(os.getenv('DASHSCOPE_API_KEY')),
        }

    @staticmethod
    def _ollama_alive() -> bool:
        try:
            import urllib.request
            with urllib.request.urlopen('http://127.0.0.1:11434/api/tags', timeout=0.3) as r:
                return r.status == 200
        except Exception:
            return False


workspace = Workspace()
