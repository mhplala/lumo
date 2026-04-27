use std::process::{Child, Command, Stdio};
use std::sync::Mutex;
use std::time::Duration;

use tauri::{AppHandle, Emitter, Manager, RunEvent, State};

struct SidecarState(Mutex<Option<Child>>);

const SIDECAR_PORT: u16 = 8731;

fn repo_root() -> std::path::PathBuf {
    // src-tauri is at <root>/lumo-app/src-tauri. repo root is 2 levels up.
    let exe = std::env::current_exe().expect("current_exe");
    let mut p = exe.clone();
    // walk up until we find a path containing "lumo-backend"
    for _ in 0..10 {
        if p.join("lumo-backend").exists() {
            return p;
        }
        if !p.pop() { break; }
    }
    // Fallback: try CARGO_MANIFEST_DIR relative path at compile-time.
    let manifest = std::path::Path::new(env!("CARGO_MANIFEST_DIR"));
    manifest.parent().and_then(|p| p.parent()).unwrap_or(manifest).to_path_buf()
}

fn spawn_sidecar() -> Option<Child> {
    let root = repo_root();
    let backend = root.join("lumo-backend");
    if !backend.exists() {
        eprintln!("[lumo] backend not found at {}", backend.display());
        return None;
    }

    // Prefer a local venv if present, else fall back to system python3.
    let venv_py = backend.join(".venv/bin/python");
    let python = if venv_py.exists() { venv_py } else { std::path::PathBuf::from("python3") };

    let child = Command::new(python)
        .current_dir(&backend)
        .arg("-m").arg("uvicorn")
        .arg("app.main:app")
        .arg("--host").arg("127.0.0.1")
        .arg("--port").arg(SIDECAR_PORT.to_string())
        .stdout(Stdio::inherit())
        .stderr(Stdio::inherit())
        .spawn();

    match child {
        Ok(c) => Some(c),
        Err(e) => {
            eprintln!("[lumo] failed to spawn sidecar: {}", e);
            None
        }
    }
}

async fn wait_for_sidecar(app: AppHandle) {
    let url = format!("http://127.0.0.1:{}/health", SIDECAR_PORT);
    let client = reqwest::Client::new();
    for _ in 0..60 {
        if let Ok(res) = client.get(&url).send().await {
            if res.status().is_success() {
                let _ = app.emit("sidecar-ready", ());
                return;
            }
        }
        tokio::time::sleep(Duration::from_millis(250)).await;
    }
    let _ = app.emit("sidecar-timeout", ());
}

#[tauri::command]
fn sidecar_port() -> u16 { SIDECAR_PORT }

#[tauri::command]
fn kill_sidecar(state: State<'_, SidecarState>) -> Result<(), String> {
    let mut guard = state.0.lock().unwrap();
    if let Some(mut c) = guard.take() {
        let _ = c.kill();
    }
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let child = spawn_sidecar();

    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .manage(SidecarState(Mutex::new(child)))
        .invoke_handler(tauri::generate_handler![sidecar_port, kill_sidecar])
        .setup(|app| {
            let handle = app.handle().clone();
            tauri::async_runtime::spawn(async move {
                wait_for_sidecar(handle).await;
            });
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error building tauri app")
        .run(|app, event| {
            if let RunEvent::Exit = event {
                if let Some(state) = app.try_state::<SidecarState>() {
                    if let Ok(mut guard) = state.0.lock() {
                        if let Some(mut c) = guard.take() {
                            let _ = c.kill();
                        }
                    }
                }
            }
        });
}
