import { useEffect, useState } from 'react';
import { useApp } from '../shell/AppContext';
import { Icon } from '../shell/Icon';
import { PageHeader } from '../components';
import { Empty } from '../components/Empty';
import { useWSProgress, type ProgressEvent } from '../api/ws';
import { asset } from '../lib/asset';
import { api } from '../api/client';

export function CaptureScreen() {
  const { setRoute, project } = useApp();
  const [taskId, setTaskId] = useState<string | null>(() => sessionStorage.getItem('lumo:captureTaskId'));
  const { events, latest } = useWSProgress(taskId);

  useEffect(() => {
    const onStorage = () => setTaskId(sessionStorage.getItem('lumo:captureTaskId'));
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  if (!taskId) {
    return (
      <div className="page"><div className="page-inner">
        <PageHeader eyebrow="采集" title="没有进行中的采集任务" meta="先从「新建任务」发起一次采集。" />
        <Empty
          icon="globe" title="等待新任务"
          hint="点击左侧「新建任务」输入直播 URL 并开始采集。"
          action={<button className="btn primary" onClick={() => setRoute('new')}><Icon name="plus" />新建任务</button>}
        />
      </div></div>
    );
  }

  const pct = latest?.pct ?? 0;
  const done = latest?.done ?? false;
  const phase = latest?.phase ?? 'starting';
  const cover = project.thumbs?.[0];

  return (
    <div className="page"><div className="page-inner">
      <PageHeader
        eyebrow={`当前任务 · ${project.title || 'main'}`}
        title={done ? '采集完成' : '正在采集直播流'}
        meta="Playwright 自动化浏览器复用登录态，监听 HLS 分片并用 ffmpeg 实时落盘。"
        actions={<>
          <button className="btn" onClick={() => setRoute('queue')}><Icon name="eye" />任务队列</button>
          <button className="btn ghost" onClick={async () => {
            if (taskId) { try { await api.cancelTask(taskId); } catch { /* backend may be offline */ } }
            sessionStorage.removeItem('lumo:captureTaskId');
            setTaskId(null);
            setRoute('projects');
          }}><Icon name="close" />取消</button>
        </>}
      />

      <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr', gap: 14 }}>
        <div className="card elev" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ aspectRatio: '16/9', background: '#000', position: 'relative', overflow: 'hidden' }}>
            {cover && <img src={asset(cover)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
            <div style={{ position: 'absolute', top: 12, left: 12, display: 'flex', gap: 6 }}>
              <span className="chip" style={{ background: 'rgba(0,0,0,0.5)', borderColor: 'transparent', color: '#fff' }}>
                <span className="dot" style={{ background: '#ff5e5e', animation: 'pulse 1.2s ease-in-out infinite' }} />
                {done ? 'DONE' : 'REC LIVE'}
              </span>
            </div>
          </div>
          <div style={{ padding: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
              <div className="h3" style={{ flex: 1 }}>采集进度</div>
              <div className="num" style={{ fontSize: 22, fontWeight: 600 }}>
                {Math.round(pct * 100)}<span className="dim" style={{ fontSize: 12 }}>%</span>
              </div>
            </div>
            <div className={`bar ${done ? '' : 'striped'}`}><span style={{ width: `${pct * 100}%` }} /></div>
            <div className="mono dim" style={{ marginTop: 10, fontSize: 11 }}>
              phase: {phase} · task: {taskId.slice(0, 8)}
            </div>
            {done && (
              <button className="btn primary" style={{ marginTop: 14 }} onClick={() => setRoute('analysis')}>
                <Icon name="arrow" />进入分析
              </button>
            )}
          </div>
        </div>

        <div className="card" style={{ padding: 0, display: 'flex', flexDirection: 'column' }}>
          <div style={{ padding: '12px 14px', borderBottom: '1px solid var(--line)', display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="h3">实时日志</div>
            <div className="chip run" style={{ marginLeft: 'auto' }}><span className="dot" />WebSocket</div>
          </div>
          <div className="scroll" style={{ flex: 1, padding: 10, overflow: 'auto', maxHeight: 420, fontSize: 11.5 }}>
            {events.length === 0 ? (
              <div className="dim" style={{ padding: 10, fontSize: 11.5 }}>
                <Icon name="clock" size={11} /> 等待后端事件…
              </div>
            ) : events.map((e: ProgressEvent, i: number) => (
              <div key={i} className="mono" style={{
                padding: '3px 6px', display: 'flex', gap: 10,
                color: e.phase === 'error' ? 'var(--warn)' : 'var(--ink-2)',
              }}>
                <span className="dim">{String(Math.round(e.pct * 100)).padStart(3, ' ')}%</span>
                <span style={{ color: 'var(--ink-4)' }}>[{e.phase.toUpperCase()}]</span>
                <span style={{ color: 'var(--ink)', flex: 1 }}>{e.log || ''}</span>
              </div>
            ))}
          </div>
          <div style={{ padding: '10px 14px', borderTop: '1px solid var(--line)', display: 'flex', alignItems: 'center', gap: 10, fontSize: 11.5 }}>
            <Icon name="check" size={12} />
            <span className="dim">采集完成后自动进入分析阶段</span>
            <button className="btn tiny" style={{ marginLeft: 'auto' }} onClick={() => setRoute('analysis')}>跳过 →</button>
          </div>
        </div>
      </div>
    </div></div>
  );
}
