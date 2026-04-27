import { useRef, useState } from 'react';
import { useApp } from '../shell/AppContext';
import { Icon } from '../shell/Icon';
import { PageHeader } from '../components';
import { api } from '../api/client';

type Method = 'url' | 'upload' | 'record';

export function NewTaskScreen() {
  const { setRoute, project } = useApp();
  const [method, setMethod] = useState<Method>('url');
  const [url, setUrl] = useState('');
  const [durationMin, setDurationMin] = useState<15 | 30 | 60 | 'custom'>(30);
  const [launching, setLaunching] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [uploadState, setUploadState] = useState<{
    name: string; pct: number; sizeMb?: number; done: boolean; error?: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const submitFile = async (file: File) => {
    setUploadState({ name: file.name, pct: 0, done: false });
    try {
      // No XHR progress for fetch — show indeterminate by jumping to 50%.
      setUploadState((s) => s ? { ...s, pct: 0.5 } : s);
      const pid = project.id || 'main';
      const r = await api.uploadVideo(pid, file);
      setUploadState({ name: file.name, pct: 1, sizeMb: r.size_mb, done: true });
      // Uploads don't produce a capture task, so without this the capture
      // screen would just sit at "no task in progress" forever. Kick off
      // analyze (which auto-extracts audio from the uploaded video) and
      // reuse the captureTaskId slot so the progress UI wires up immediately.
      try {
        const a = await api.startAnalysis(pid);
        sessionStorage.setItem('lumo:captureTaskId', a.task_id);
      } catch {
        // Leave the user on the upload card if the backend is offline —
        // Capture screen's empty state is more confusing than a visible error.
      }
      setTimeout(() => setRoute('capture'), 500);
    } catch (e) {
      setUploadState({ name: file.name, pct: 0, done: false, error: String(e) });
    }
  };

  const pickFile = async () => {
    // Try Tauri dialog first; fall back to hidden <input>.
    try {
      const dialog: any = await import('@tauri-apps/plugin-dialog');
      const picked = await dialog.open({
        multiple: false,
        directory: false,
        filters: [{ name: 'Video', extensions: ['mp4', 'mov', 'mkv', 'flv', 'webm'] }],
      });
      if (!picked || Array.isArray(picked)) return;
      // Try to read bytes via @tauri-apps/plugin-fs (may not be installed); else fall back to <input>.
      try {
        const fs: any = await import('@tauri-apps/plugin-fs' as any);
        const bytes: Uint8Array = await fs.readFile(picked);
        const name = String(picked).split(/[\\/]/).pop() || 'video.mp4';
        const ab = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
        const file = new File([ab], name, { type: 'video/mp4' });
        await submitFile(file);
      } catch {
        fileInputRef.current?.click();
      }
    } catch {
      // Tauri plugin not available (browser dev) → use hidden input.
      fileInputRef.current?.click();
    }
  };

  const launch = async () => {
    if (!url.trim()) {
      setErr('请输入直播间链接');
      return;
    }
    setErr(null);
    setLaunching(true);
    try {
      const sec = durationMin === 'custom' ? 30 * 60 : (durationMin as number) * 60;
      const r = await api.startCapture({ url: url.trim(), duration_sec: sec });
      sessionStorage.setItem('lumo:captureTaskId', r.task_id);
      setRoute('capture');
    } catch (e) {
      setErr(String(e));
    } finally {
      setLaunching(false);
    }
  };

  return (
    <div className="page"><div className="page-inner" style={{ maxWidth: 880 }}>
      <PageHeader
        eyebrow="新建任务"
        title="导入直播或视频"
        meta="Lumo 会自动完成采集 → 分析 → 切片 → 包装 → 评测的全流程。"
      />

      <div className="card elev" style={{ padding: 0 }}>
        <div style={{ display: 'flex', borderBottom: '1px solid var(--line)' }}>
          {([
            ['url', '直播 URL', 'link'],
            ['upload', '本地视频', 'download'],
            ['record', '录制录屏', 'camera'],
          ] as const).map(([k, l, ic]) => (
            <button key={k} onClick={() => setMethod(k)}
              style={{
                flex: 1, padding: '14px 16px', appearance: 'none', border: 0, background: 'transparent',
                color: method === k ? 'var(--ink)' : 'var(--ink-3)',
                fontSize: 13, fontWeight: 500, cursor: 'pointer',
                borderBottom: method === k ? '2px solid var(--accent)' : '2px solid transparent',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, fontFamily: 'inherit',
              }}>
              <Icon name={ic} /> {l}
            </button>
          ))}
        </div>

        <div style={{ padding: 22 }}>
          {method === 'url' && (
            <>
              <div className="eyebrow" style={{ marginBottom: 8 }}>直播间链接</div>
              <div style={{ display: 'flex', gap: 8, marginBottom: 18 }}>
                <input
                  className="input"
                  placeholder="https://live.tiktok.com/room/..."
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  style={{ height: 36, fontSize: 13 }}
                />
                <button
                  className="btn"
                  style={{ height: 36 }}
                  disabled={!url.trim()}
                  onClick={async () => {
                    const u = url.trim();
                    if (!u) return;
                    try {
                      const { open } = await import('@tauri-apps/plugin-shell');
                      await open(u);
                    } catch {
                      window.open(u, '_blank', 'noopener');
                    }
                  }}
                ><Icon name="eye" />预览</button>
              </div>
              {err && (
                <div className="card" style={{
                  background: 'oklch(0.7 0.19 25 / 0.1)', borderColor: 'oklch(0.7 0.19 25 / 0.3)',
                  color: 'var(--danger)', padding: 10, fontSize: 12, marginBottom: 14,
                }}>{err}</div>
              )}
              <div className="eyebrow" style={{ marginBottom: 10 }}>支持的平台</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 8, marginBottom: 18 }}>
                {['TikTok Arena', '抖音直播', '小红书直播', '快手直播', '淘宝直播', 'YouTube Live', 'B站直播', '自定义 RTMP']
                  .map((p, i) => (
                  <div key={p} className="card" style={{ padding: 10, display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }}>
                    <div style={{ width: 8, height: 8, borderRadius: 2, background: i < 6 ? 'var(--accent)' : 'var(--ink-4)' }} />
                    {p}
                  </div>
                ))}
              </div>
            </>
          )}
          {method === 'upload' && (
            <div style={{ border: '1.5px dashed var(--line-strong)', borderRadius: 10, padding: 40, textAlign: 'center', background: 'var(--bg-3)' }}
              onDragOver={(e) => { e.preventDefault(); }}
              onDrop={(e) => {
                e.preventDefault();
                const f = e.dataTransfer.files?.[0];
                if (f) submitFile(f);
              }}
            >
              <Icon name="download" size={28} />
              <div style={{ marginTop: 12, fontSize: 14, fontWeight: 500 }}>将视频文件拖到这里</div>
              <div className="muted" style={{ fontSize: 12, marginTop: 6 }}>支持 mp4 / mov / mkv / flv · 最大 4 GB</div>
              <button className="btn" style={{ marginTop: 14 }} onClick={pickFile} disabled={!!uploadState && !uploadState.done && !uploadState.error}>选择文件</button>
              <input
                ref={fileInputRef}
                type="file"
                accept="video/mp4,video/quicktime,video/x-matroska,video/x-flv,video/webm"
                style={{ display: 'none' }}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) submitFile(f);
                  e.target.value = '';
                }}
              />
              {uploadState && (
                <div style={{ marginTop: 18, textAlign: 'left' }}>
                  <div className="mono" style={{ fontSize: 11.5, marginBottom: 6 }}>
                    {uploadState.name} {uploadState.sizeMb != null && `· ${uploadState.sizeMb.toFixed(1)} MB`}
                  </div>
                  {uploadState.error ? (
                    <div className="dim" style={{ color: 'var(--warn)', fontSize: 12 }}>上传失败：{uploadState.error}</div>
                  ) : (
                    <>
                      <div className={`bar ${uploadState.done ? '' : 'striped'}`}>
                        <span style={{ width: `${Math.round(uploadState.pct * 100)}%` }} />
                      </div>
                      <div className="dim mono" style={{ fontSize: 11, marginTop: 6 }}>
                        {uploadState.done ? '上传完成 → 进入采集视图…' : '上传中…'}
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          )}
          {method === 'record' && (
            <div style={{ padding: 20, opacity: 0.55, pointerEvents: 'none' }} aria-disabled="true">
              <div className="eyebrow">屏幕源</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 8, marginTop: 8 }}>
                {([['整个屏幕', true], ['应用窗口', false], ['浏览器标签', false]] as const).map(([l, s]) => (
                  <div key={l} className="card" style={{ padding: 18, textAlign: 'center', borderColor: s ? 'var(--accent)' : 'var(--line)' }}>
                    <Icon name="camera" size={22} />
                    <div style={{ marginTop: 10, fontSize: 12.5, fontWeight: 500 }}>{l}</div>
                  </div>
                ))}
              </div>
              <div className="dim" style={{ fontSize: 12, marginTop: 14, textAlign: 'center' }}>
                录屏采集即将上线
              </div>
            </div>
          )}
        </div>

        <div style={{ padding: '16px 22px', borderTop: '1px solid var(--line)', display: 'flex', alignItems: 'center', gap: 10 }}>
          <div className="eyebrow">采集时长</div>
          <div className="seg">
            <button className={durationMin === 15 ? 'on' : ''} onClick={() => setDurationMin(15)}>15 分钟</button>
            <button className={durationMin === 30 ? 'on' : ''} onClick={() => setDurationMin(30)}>30 分钟</button>
            <button className={durationMin === 60 ? 'on' : ''} onClick={() => setDurationMin(60)}>1 小时</button>
            <button className={durationMin === 'custom' ? 'on' : ''} onClick={() => setDurationMin('custom')}>自定义</button>
          </div>
          <div style={{ flex: 1 }} />
          <button className="btn ghost" onClick={() => setRoute('projects')}>取消</button>
          <button className="btn primary lg" onClick={launch} disabled={launching}>
            <Icon name="sparkle" />{launching ? '启动中…' : '开始采集'}
          </button>
        </div>
      </div>

      <div className="eyebrow" style={{ marginTop: 24, marginBottom: 10 }}>管线预览</div>
      <div style={{ display: 'flex', gap: 0, overflow: 'hidden', border: '1px solid var(--line)', borderRadius: 8, background: 'var(--bg-2)' }}>
        {['采集', '音频', '帧提取', 'ASR', '视觉', '结构', '选句', '剪辑', '评测'].map((s, i, arr) => (
          <div key={s} style={{ flex: 1, padding: '10px 14px', textAlign: 'center', borderRight: i < arr.length - 1 ? '1px solid var(--line)' : 0, position: 'relative' }}>
            <div className="mono dim" style={{ fontSize: 10 }}>STEP {i + 1}</div>
            <div style={{ fontSize: 12, marginTop: 2 }}>{s}</div>
          </div>
        ))}
      </div>
    </div></div>
  );
}
