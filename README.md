# Lumo

Mac desktop app that turns a long live-stream into a 35–50s vertical short.
Tauri + React frontend, FastAPI Python sidecar, Whisper ASR, LLM-driven sentence
selection, ffmpeg + Remotion render.

```
upload / capture  →  audio (ffmpeg)  →  ASR (Whisper)
                                         ↓
                              narrative select (LLM)
                                         ↓
                                clip cut + concat (ffmpeg)
                                         ↓
                                花字 overlay (Remotion)
                                         ↓
                                    optional eval (Qwen-Omni)
```

## Layout

```
lumo-app/         Tauri 2 + React 18 + Vite — 12-screen workspace UI
lumo-backend/     FastAPI sidecar on 127.0.0.1:8731
                  - /tasks/* spawn long-running pipeline jobs
                  - /ws/progress streams per-task events
                  - /config persists vision_enabled, select_provider, key
flower-text/      Remotion 花字 overlay project
grab_live_video.py    Playwright + ffmpeg HLS capture
qwen_omni_analyze.py  Qwen-Omni-Flash → highlights.json
harness.py            Iterative cut + Qwen-Omni evaluation loop
generate_props.py     Build Remotion props from editor_clips.json
render_flower.sh      Cut + join + Remotion render driver
```

## Run

```bash
# 1. Backend deps
cd lumo-backend
python3 -m venv .venv && . .venv/bin/activate
pip install -r requirements.txt

# 2. Frontend + Tauri (spawns the sidecar automatically)
cd ../lumo-app
npm install
npm run tauri dev
```

The Tauri shell spawns `lumo-backend/.venv/bin/python -m uvicorn app.main:app`
on startup; you don't need to run it separately unless you're testing the API
in isolation.

### Optional: Remotion render

```bash
cd flower-text && npm install   # one-time, fetches @rspack native binding
```

### Selection model

By default the sentence picker runs locally via Ollama (`qwen3.5:0.8b`,
override with `LUMO_SELECT_MODEL`). Switch to cloud DashScope from the
Settings screen — the API key is saved to `lumo_config.json` and applied
without restart. Falls back to `DASHSCOPE_API_KEY` env var when the UI
field is empty.

## Notes

- `lumo_config.json` is per-machine (gitignored) — it stores the selection
  provider, vision toggle, and DashScope API key.
- `lumo-backend/.env.example` lists the env vars the sidecar reads on boot.
- The Settings screen has a "视觉分析" toggle. It's off by default — pure
  ASR pipeline. Turning it on preserves any existing `frame_description`
  rows in `transcript.jsonl`; wiring an actual multimodal model is left as
  future work (see `transcribe.py` legacy path for the shape).
