import { useApp } from './AppContext';

function TrafficLights() {
  return (
    <div className="traffic" data-tauri-drag-region="false">
      <i onClick={async () => {
        const w = await import('@tauri-apps/api/window').catch(() => null);
        w?.getCurrentWindow().close();
      }} />
      <i onClick={async () => {
        const w = await import('@tauri-apps/api/window').catch(() => null);
        w?.getCurrentWindow().minimize();
      }} />
      <i onClick={async () => {
        const w = await import('@tauri-apps/api/window').catch(() => null);
        w?.getCurrentWindow().toggleMaximize();
      }} />
    </div>
  );
}

export function Titlebar() {
  const { project } = useApp();
  return (
    <div className="titlebar" data-tauri-drag-region style={{ position: 'relative' }}>
      <TrafficLights />
      <div className="title">Lumo — {project.title}</div>
      <div className="titlebar-actions">
        <span className="chip run"><span className="dot" />3 个任务运行中</span>
      </div>
    </div>
  );
}
