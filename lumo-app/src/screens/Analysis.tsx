import { useEffect, useState } from 'react';
import { useApp } from '../shell/AppContext';
import { Icon } from '../shell/Icon';
import { PageHeader, TrackRow } from '../components';
import { Empty } from '../components/Empty';
import { fmtTime } from '../lib/format';
import { asset } from '../lib/asset';
import { api } from '../api/client';
import type { ASRSentence, VisionFrame, Structure, StructureSegment, PipelineStep } from '../api/types';

type HoverItem =
  | { type: 'asr'; data: ASRSentence }
  | { type: 'vision'; data: VisionFrame }
  | { type: 'seg'; data: StructureSegment };

export function AnalysisScreen() {
  const { showVision, project, setRoute } = useApp();
  const [hover, setHover] = useState<HoverItem | null>(null);
  const [asr, setAsr] = useState<ASRSentence[]>([]);
  const [vision, setVision] = useState<VisionFrame[]>([]);
  const [structure, setStructure] = useState<Structure | null>(null);
  const [pipeline, setPipeline] = useState<PipelineStep[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const id = project.id || 'main';
    Promise.all([
      api.getAsr(id), api.getVision(id), api.getStructure(id), api.getPipeline(id),
    ]).then(([a, v, s, p]) => {
      setAsr(a); setVision(v); setStructure(s); setPipeline(p); setLoaded(true);
    });
  }, [project.id]);

  // Derive timeline width from real ASR span
  const maxT = Math.max(
    ...asr.map((a) => a.t + a.d),
    ...vision.map((v) => v.t + 10),
    ...(structure?.segments.map((s) => s.to) ?? []),
    600,
  );
  const totalT = Math.min(maxT, 1856);
  const W = 1040;
  const tToX = (t: number) => (Math.min(t, totalT) / totalT) * W;

  const segStyle: Record<string, string> = {
    intro: 'var(--ink-4)', product: 'oklch(0.72 0.12 240)',
    pricing: 'oklch(0.8 0.14 50)', interaction: 'oklch(0.78 0.14 160)', other: 'var(--ink-4)',
  };

  const hasAnyData = asr.length || vision.length || (structure?.segments.length ?? 0);

  return (
    <div className="page"><div className="page-inner" style={{ maxWidth: 1260 }}>
      <PageHeader
        eyebrow={`管线 · ${pipeline.filter((p) => p.status === 'done').length} / ${pipeline.length || 9} 已完成`}
        title="分析时间轴"
        meta="ASR + 视觉两条管线并行跑完后，时间轴会在此对齐到秒。悬停任一轨可预览。"
        actions={<>
          <button className="btn" onClick={() => setRoute('queue')}><Icon name="eye" />任务队列</button>
          <button className="btn primary" onClick={() => setRoute('structure')}><Icon name="arrow" />进入结构</button>
        </>}
      />

      {pipeline.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${pipeline.length}, 1fr)`, gap: 6, marginBottom: 20 }}>
          {pipeline.map((p, i) => (
            <div key={p.id} className="card" style={{
              padding: 10,
              borderColor: p.status === 'run' ? 'var(--accent)' : 'var(--line)',
              background: p.status === 'run' ? 'var(--accent-soft)' : 'var(--bg-2)',
              position: 'relative', overflow: 'hidden', minWidth: 0,
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4, minWidth: 0 }}>
                <div className="mono dim" style={{ fontSize: 10, flexShrink: 0 }}>{(i + 1).toString().padStart(2, '0')}</div>
                <div style={{ fontSize: 12, fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0, flex: 1 }}>{p.label}</div>
                {p.status === 'done' && <Icon name="check" size={11} />}
                {p.status === 'run' && <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--info)', flexShrink: 0, animation: 'pulse 1.2s ease-in-out infinite' }} />}
              </div>
              <div className="mono dim" style={{ fontSize: 10, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.desc}</div>
              {p.time && <div className="mono" style={{ fontSize: 10.5, color: p.status === 'run' ? 'var(--accent)' : 'var(--ink-3)', marginTop: 4, whiteSpace: 'nowrap' }}>{p.time}</div>}
              {p.status === 'run' && (
                <div className="bar" style={{ marginTop: 6, height: 2 }}><span style={{ width: `${p.pct * 100}%` }} /></div>
              )}
            </div>
          ))}
        </div>
      )}

      {loaded && !hasAnyData ? (
        <Empty
          icon="waves" title="尚无分析数据"
          hint="需要先完成采集与 ASR / 视觉分析。"
          action={<button className="btn primary" onClick={() => setRoute('new')}><Icon name="plus" />新建任务</button>}
        />
      ) : (
        <div className="card" style={{ padding: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
            <div className="h2">三轨时间轴</div>
            <span className="chip neutral mono">0:00 → {fmtTime(totalT)}</span>
            <div style={{ flex: 1 }} />
          </div>

          <div style={{ position: 'relative', marginLeft: 124, marginRight: 10, marginBottom: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10 }} className="dim mono">
              {[0, 0.25, 0.5, 0.75, 1].map((f) => <span key={f}>{fmtTime(totalT * f)}</span>)}
            </div>
            <div style={{ height: 4, marginTop: 2, background: 'linear-gradient(to right, var(--line-strong) 1px, transparent 1px)', backgroundSize: `${W / 10}px 100%` }} />
          </div>

          <TrackRow label="视频" sub={project.thumbs.length ? `${project.thumbs.length} 帧采样` : '无'} color="var(--ink-3)">
            {project.thumbs.length > 0 && (
              <div style={{ display: 'flex', height: '100%', gap: 2 }}>
                {project.thumbs.concat(project.thumbs).concat(project.thumbs).slice(0, 30).map((src, i) => (
                  <div key={i} style={{ flex: 1, backgroundImage: `url(${asset(src)})`, backgroundSize: 'cover', backgroundPosition: 'center', borderRadius: 2, opacity: 0.85 }} />
                ))}
              </div>
            )}
          </TrackRow>

          <TrackRow label="ASR" sub={`Whisper · ${asr.length} 句`} color="oklch(0.82 0.16 135)">
            <div style={{ position: 'relative', height: '100%' }}>
              {asr.filter((a) => a.t < totalT).map((a, i) => (
                <div key={i}
                  onMouseEnter={() => setHover({ type: 'asr', data: a })}
                  onMouseLeave={() => setHover(null)}
                  style={{
                    position: 'absolute', top: 4, bottom: 4,
                    left: tToX(a.t), width: Math.max(3, tToX(a.t + a.d) - tToX(a.t)),
                    background: a.sel ? 'var(--accent)' : 'oklch(0.82 0.16 135 / 0.3)',
                    borderRadius: 2, cursor: 'pointer',
                  }}
                />
              ))}
            </div>
          </TrackRow>

          {showVision && (
            <TrackRow label="视觉" sub={`${vision.length} 帧描述`} color="oklch(0.72 0.12 240)">
              <div style={{ position: 'relative', height: '100%' }}>
                {vision.filter((v) => v.t < totalT).map((v, i) => (
                  <div key={i}
                    onMouseEnter={() => setHover({ type: 'vision', data: v })}
                    onMouseLeave={() => setHover(null)}
                    style={{
                      position: 'absolute', top: 4, bottom: 4,
                      left: tToX(Math.max(0, v.t - 8)), width: Math.max(tToX(16), 32),
                      background: 'oklch(0.72 0.12 240 / 0.32)',
                      border: '1px solid oklch(0.72 0.12 240 / 0.6)',
                      borderRadius: 4, padding: '3px 6px',
                      fontSize: 10.5, color: '#fff',
                      overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                    }}>{v.tag || v.desc.slice(0, 10)}</div>
                ))}
              </div>
            </TrackRow>
          )}

          <TrackRow label="结构" sub={`${structure?.segments.length ?? 0} 段`} color="oklch(0.72 0.14 310)">
            <div style={{ position: 'relative', height: '100%' }}>
              {(structure?.segments ?? []).filter((s) => s.from < totalT).map((s, i) => (
                <div key={i}
                  onMouseEnter={() => setHover({ type: 'seg', data: s })}
                  onMouseLeave={() => setHover(null)}
                  style={{
                    position: 'absolute', top: 6, bottom: 6,
                    left: tToX(s.from), width: tToX(Math.min(totalT, s.to)) - tToX(s.from),
                    background: segStyle[s.type] || 'var(--ink-4)',
                    opacity: 0.3, borderRadius: 3,
                    display: 'flex', alignItems: 'center', padding: '0 8px',
                    fontSize: 10.5, color: '#fff', whiteSpace: 'nowrap', overflow: 'hidden',
                  }}>{s.desc}</div>
              ))}
            </div>
          </TrackRow>

          <div className="card" style={{ marginTop: 14, padding: 12, background: 'var(--bg-3)', minHeight: 62 }}>
            {hover ? (
              <div>
                <div className="eyebrow" style={{ marginBottom: 4 }}>
                  {hover.type === 'asr' && 'ASR 句子'}
                  {hover.type === 'vision' && '视觉描述'}
                  {hover.type === 'seg' && '结构段'}
                  <span className="mono dim" style={{ marginLeft: 8 }}>
                    {'t' in hover.data
                      ? fmtTime((hover.data as ASRSentence | VisionFrame).t)
                      : `${fmtTime((hover.data as StructureSegment).from)} → ${fmtTime((hover.data as StructureSegment).to)}`}
                  </span>
                </div>
                <div style={{ fontSize: 13 }}>
                  {hover.type === 'asr'
                    ? (hover.data as ASRSentence).text
                    : (hover.data as VisionFrame | StructureSegment).desc}
                </div>
              </div>
            ) : (
              <div className="dim" style={{ fontSize: 12, display: 'flex', alignItems: 'center', gap: 10 }}>
                <Icon name="sparkle" size={12} />
                悬停任何色块预览内容。
              </div>
            )}
          </div>
        </div>
      )}
    </div></div>
  );
}
