import { useEffect, useState } from 'react';
import { useApp } from '../shell/AppContext';
import { Icon } from '../shell/Icon';
import { PageHeader } from '../components';
import { Empty } from '../components/Empty';
import { api, LUMO_API_BASE } from '../api/client';
import { asset } from '../lib/asset';
import type { Version } from '../api/types';

async function revealInFinder(path: string) {
  try {
    const { open } = await import('@tauri-apps/plugin-shell');
    await open(path);
  } catch {
    window.open(path, '_blank');
  }
}

export function ExportScreen() {
  const { project, setRoute } = useApp();
  const [versions, setVersions] = useState<Version[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [selected, setSelected] = useState<string>('');
  const [compare, setCompare] = useState(false);

  const reload = async () => {
    const d = await api.getVersions(project.id || 'main');
    setVersions(d);
    setLoaded(true);
    return d;
  };

  useEffect(() => {
    reload().then((d) => { if (d.length) setSelected(d[0].v); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.id]);

  if (loaded && versions.length === 0) {
    return (
      <div className="page"><div className="page-inner">
        <PageHeader eyebrow="导出" title="暂无版本" meta="每次渲染成片后会生成一个版本。" />
        <Empty
          icon="export" title="还没有导出过"
          hint="先在 Timeline / Package 屏发起渲染。"
          action={<button className="btn primary" onClick={() => setRoute('timeline')}><Icon name="arrow" />前往时间轴</button>}
        />
      </div></div>
    );
  }

  if (!loaded) return <div className="page"><div className="page-inner"><Empty icon="clock" title="加载中…" /></div></div>;

  const cur = versions.find((v) => v.v === selected) ?? versions[0];

  return (
    <div className="page"><div className="page-inner">
      <PageHeader
        eyebrow={`导出 · ${versions.length} 个版本`}
        title="成片 & 版本对比"
        meta="每轮评测迭代都会生成一个版本。你可以对比、回滚、或基于任意版本开新分支。"
        actions={<>
          <button className="btn primary" onClick={() => {
            const name = selected ? `highlight_${selected}.mp4` : 'highlight_final.mp4';
            revealInFinder(`${LUMO_API_BASE}/frames/../${name}`);
          }}><Icon name="download" />打开成片</button>
        </>}
      />

      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.min(versions.length, 3)}, 1fr)`, gap: 12, marginBottom: 20 }}>
        {versions.map((v) => (
          <div key={v.v} className="card elev" onClick={() => setSelected(v.v)}
            style={{
              padding: 0, overflow: 'hidden', cursor: 'pointer',
              borderColor: selected === v.v ? 'var(--accent)' : 'var(--line)',
              boxShadow: selected === v.v ? '0 0 0 3px var(--accent-soft)' : 'var(--shadow-1)',
            }}>
            <div style={{
              aspectRatio: '9/16', maxHeight: 260, background: '#000',
              position: 'relative', margin: '14px auto 0', width: '48%',
              borderRadius: 10, overflow: 'hidden',
            }}>
              {v.cover && <img src={asset(v.cover)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
              {v.duration > 0 && (
                <div style={{ position: 'absolute', bottom: 6, left: 6, background: 'rgba(0,0,0,0.6)', padding: '2px 6px', borderRadius: 4 }}>
                  <span className="mono" style={{ color: '#fff', fontSize: 10 }}>{v.duration}s</span>
                </div>
              )}
            </div>
            <div style={{ padding: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                <span className="mono" style={{ fontSize: 11, fontWeight: 600, color: 'var(--accent)' }}>{v.v.toUpperCase()}</span>
                <span className="h3" style={{ fontWeight: 500 }}>{v.label}</span>
                <div style={{ flex: 1 }} />
                {v.score > 0 && (
                  <div className="num" style={{ fontSize: 16, fontWeight: 600, color: 'var(--accent)' }}>{v.score.toFixed(1)}</div>
                )}
              </div>
              {v.notes && <div className="dim" style={{ fontSize: 11.5, marginBottom: 8 }}>{v.notes}</div>}
              {v.date && <div className="mono dim" style={{ fontSize: 10.5 }}>{v.date}</div>}
            </div>
          </div>
        ))}
      </div>

      <div className="card" style={{ padding: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
          <div className="h3">{cur.label} · 分数</div>
          {cur.duration > 0 && <span className="chip mono">{cur.duration}s</span>}
          <div style={{ flex: 1 }} />
          <button
            className={`btn tiny ${compare ? 'on' : ''}`}
            disabled={versions.length < 2 || cur.v === 'v1'}
            title={versions.length < 2 ? '至少需要 2 个版本才能对比' : '对比 v1 ↔ 当前'}
            onClick={() => setCompare((x) => !x)}
          ><Icon name="eye" />对比 v1 ↔ {cur.v}</button>
          <button className="btn tiny" onClick={() => {
            revealInFinder(`${LUMO_API_BASE}/frames/../highlight_${cur.v}.mp4`);
          }}><Icon name="download" />MP4</button>
          <a
            className="btn tiny"
            href={api.getSrtUrl(project.id || 'main', cur.v)}
            download
          ><Icon name="download" />SRT</a>
        </div>

        {compare && versions.length >= 2 ? (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div>
              <div className="eyebrow" style={{ marginBottom: 6 }}>v1 (基线)</div>
              <video
                src={`${LUMO_API_BASE}/frames/../highlight_v1.mp4`}
                controls
                style={{ width: '100%', background: '#000', borderRadius: 8 }}
              />
            </div>
            <div>
              <div className="eyebrow" style={{ marginBottom: 6 }}>{cur.v} (当前)</div>
              <video
                src={`${LUMO_API_BASE}/frames/../highlight_${cur.v}.mp4`}
                controls
                style={{ width: '100%', background: '#000', borderRadius: 8 }}
              />
            </div>
          </div>
        ) : (
          <div className="num" style={{ fontSize: 40, fontWeight: 600, color: 'var(--accent)' }}>
            {cur.score.toFixed(1)}<span className="dim" style={{ fontSize: 14 }}> / 10</span>
          </div>
        )}

        <div style={{ marginTop: 18, paddingTop: 18, borderTop: '1px solid var(--line)', display: 'flex', gap: 14 }}>
          <button className="btn" onClick={() => setRoute('editor')}><Icon name="back" />基于此版本重剪</button>
          <button className="btn" onClick={() => setRoute('eval')}><Icon name="sparkle" />查看评测</button>
          <div style={{ flex: 1 }} />
          <button className="btn ghost" onClick={async () => {
            if (!confirm('删除版本 ' + cur.v + '?')) return;
            try {
              await api.deleteVersion(project.id || 'main', cur.v);
            } catch (e) {
              alert('删除失败: ' + String(e));
              return;
            }
            const remaining = await reload();
            setSelected(remaining.length ? remaining[0].v : '');
            setCompare(false);
          }}>
            <Icon name="trash" />删除
          </button>
        </div>
      </div>
    </div></div>
  );
}
