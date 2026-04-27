"""Local video upload endpoint — saves to live_room_video.mp4 with a timestamped backup."""
from __future__ import annotations

import shutil
import time
from typing import Any, Dict
from fastapi import APIRouter, UploadFile, File, HTTPException

from ..state import REPO_ROOT

router = APIRouter()


@router.post('/projects/{project_id}/upload')
async def upload_video(project_id: str, file: UploadFile = File(...)) -> Dict[str, Any]:
    dst = REPO_ROOT / 'live_room_video.mp4'

    # Stream to a temp path first — never touch dst until we've validated the payload.
    tmp = dst.with_suffix('.mp4.incoming')
    size = 0
    chunk_size = 1024 * 1024
    try:
        with tmp.open('wb') as out:
            while True:
                chunk = await file.read(chunk_size)
                if not chunk:
                    break
                out.write(chunk)
                size += len(chunk)
    except Exception as e:
        try: tmp.unlink()
        except Exception: pass
        raise HTTPException(status_code=500, detail=f'write failed: {e}')

    # Reject tiny uploads (<10 KiB is almost certainly bogus for a video).
    if size < 10 * 1024:
        try: tmp.unlink()
        except Exception: pass
        raise HTTPException(
            status_code=400,
            detail=f'uploaded file too small ({size} bytes) — refusing to replace live_room_video.mp4',
        )

    # Payload is valid. Back up the existing file if non-trivial, then swap.
    backup: str | None = None
    if dst.exists() and dst.stat().st_size > 1024:
        ts = time.strftime('%Y%m%d-%H%M%S')
        bak = REPO_ROOT / f'live_room_video.mp4.bak-{ts}'
        try:
            shutil.copy2(dst, bak)
            backup = str(bak)
        except Exception as e:
            try: tmp.unlink()
            except Exception: pass
            raise HTTPException(status_code=500, detail=f'backup failed: {e}')

    tmp.replace(dst)

    return {
        'ok': True,
        'size_mb': round(size / 1e6, 1),
        'path': str(dst),
        'backup': backup,
    }
