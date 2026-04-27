# Lumo Mac App

Tauri 2 + Vite + React 18 + TypeScript frontend for the Lumo AI video clipping pipeline.

## Dev

```bash
# 1. Start the Python sidecar (once)
cd ../lumo-backend
python3 -m venv .venv && . .venv/bin/activate
pip install -r requirements.txt
# Tauri will spawn this automatically at app launch; you only need to run it
# manually if testing the API in isolation:
# uvicorn app.main:app --host 127.0.0.1 --port 8731

# 2. Run the desktop app (starts Vite + Rust + sidecar)
cd ../lumo-app
npm install
npm run tauri dev
```

## Layout

```
src/
├── main.tsx              entry, loads styles.css
├── App.tsx               top-level router (12 screens)
├── styles.css            verbatim from design — oklch tokens, mac-window, sidebar
├── shell/                AppContext, Sidebar, Titlebar, Tweaks, Icon
├── screens/              12 screens — one file each
├── components/           shared Chip / PageHeader / Toggle / TimelineTrack / ...
├── api/                  client.ts (HTTP), ws.ts (progress), types.ts, fixtures.ts
└── lib/                  format helpers
```

## Shortcuts

- `T` — toggle theme
- `⌘,` — toggle Tweaks panel
