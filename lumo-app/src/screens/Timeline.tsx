import { useEffect, useState } from 'react';
import { useApp } from '../shell/AppContext';
import { Icon } from '../shell/Icon';
import { TimelineTrack } from '../components';
import { Empty } from '../components/Empty';
import { fmtTime } from '../lib/format';
import { api } from '../api/client';
import { asset } from '../lib/asset';
import { roleStyle } from '../lib/roles';
import type { ASRSentence, Clip } from '../api/types';

export function TimelineScreen() {
  const { setRoute, project } = useApp();
  const [clips, setClips] = useState<Clip[]>([]);
  const [asr, setAsr] = useState<ASRSentence[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [cursor, setCursor] = useState(0);
  const [rate, setRate] = useState<0.5 | 1 | 2>(1);

  useEffect(() => {
    const id = project.id || 'main';
    Promise.all([api.getClips(id), api.getAsr(id)]).then(([c, a]) => {
      setClips(c); setAsr(a); setLoaded(true);
    });
  }, [project.id]);

  const totalOut = clips.reduce((s, c) => s + (c.end - c.start), 0);

  useEffect(() => {
    if (!playing || totalOut === 0) return;
    const step = 0.12 * rate;
    const id = setInterval(
      () => setCursor((c) => (c + step > totalOut ? 0 : c + step)),
      120,
    );
    return () => clearInterval(id);
  }, [playing, totalOut, rate]);

  if (loaded && clips.length === 0) {
    return (
      <div className="page" style={{ padding: 0, display: 'flex', flexDirection: 'column', height: '100%' }}>
        <div style={{ padding: '14px 22px', borderBottom: '1px solid var(--line)' }}>
          <div className="eyebrow">剪辑预览</div>
          <div className="h2">暂无片段</div>
        </div>
        <div style={{ padding: 40 }}>
          <Empty
            icon="timeline" title="还没有片段"
            hint="先在 Editor 勾选 ASR 句子生成 clip 列表。"
            action={<button className="btn primary" onClick={() => setRoute('editor')}><Icon name="text" />前往编辑</button>}
          />
        </div>
      </div>
    );
  }

  if (!loaded) {
    return <div className="page"><div className="page-inner"><Empty icon="clock" title="加载中…" /></div></div>;
  }

  let acc = 0;
  let currentClip = clips[0];
  let clipOffset = 0;
  for (const c of clips) {
    const dur = c.end - c.start;
    if (cursor < acc + dur) { currentClip = c; clipOffset = cursor - acc; break; }
    acc += dur;
  }
  const currentAsr = currentClip.sentences.map((i) => asr[i]).filter(Boolean);
  const curSent = currentAsr.find((s) => {
    const rel = (s.t + s.d / 2) - currentClip.start;
    return Math.abs(rel - clipOffset) < s.d / 2 + 0.3;
  }) || currentAsr[0];

  const thumbs = project.thumbs;
  const roleInfo = roleStyle[(currentClip.role as keyof typeof roleStyle)] ?? roleStyle.hook;

  return (
    <div className="page" style={{ padding: 0, display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div style={{ padding: '14px 22px', borderBottom: '1px solid var(--line)', display: 'flex', alignItems: 'center', gap: 14 }}>
        <div>
          <div className="eyebrow">剪辑预览</div>
          <div className="h2">成片时间轴 · {clips.length} 个片段 · {totalOut.toFixed(1)}s</div>
        </div>
        <div style={{ flex: 1 }} />
        <button className="btn" onClick={() => setRoute('editor')}><Icon name="back" />回到编辑</button>
        <button className="btn primary" onClick={() => setRoute('package')}>
          <Icon name="sparkle" />进入包装编辑
        </button>
      </div>

      <div style={{ flex: 1, display: 'grid', gridTemplateColumns: '420px 1fr', minHeight: 0 }}>
        <div style={{ padding: 22, borderRight: '1px solid var(--line)', display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{
            aspectRatio: '9/16', width: 280, margin: '0 auto',
            background: '#000', borderRadius: 14, overflow: 'hidden', position: 'relative',
            boxShadow: '0 14px 48px rgba(0,0,0,0.5)', border: '1px solid var(--line-strong)',
          }}>
            {thumbs.length > 0 && (
              <img src={asset(thumbs[clips.indexOf(currentClip) % thumbs.length])} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            )}
            <div style={{
              position: 'absolute', top: 12, left: 12, right: 12,
              display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start',
            }}>
              <span className="chip" style={{ background: 'rgba(0,0,0,0.55)', color: '#fff', borderColor: 'transparent' }}>
                <span className="dot" style={{ background: roleInfo.color }} />{roleInfo.label}
              </span>
              <span className="mono chip" style={{ background: 'rgba(0,0,0,0.55)', color: '#fff', borderColor: 'transparent' }}>
                {fmtTime(Math.floor(cursor))} / {fmtTime(Math.floor(totalOut))}
              </span>
            </div>
            {curSent && (
              <div style={{ position: 'absolute', bottom: 72, left: 12, right: 12, display: 'flex', justifyContent: 'center' }}>
                <div style={{
                  background: 'rgba(0,0,0,0.72)', color: '#fff',
                  padding: '7px 12px', borderRadius: 8, fontSize: 12.5, textAlign: 'center', maxWidth: '90%',
                }}>{curSent.text}</div>
              </div>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, justifyContent: 'center' }}>
            <button className="btn ghost" onClick={() => {
              const idx = clips.indexOf(currentClip);
              if (idx > 0) {
                let t = 0;
                for (let i = 0; i < idx - 1; i++) t += clips[i].end - clips[i].start;
                setCursor(t);
              }
            }}><Icon name="back" /></button>
            <button className="btn primary" style={{
              width: 44, height: 44, borderRadius: 22, padding: 0, justifyContent: 'center',
            }} onClick={() => setPlaying(!playing)}>
              <Icon name={playing ? 'pause' : 'play'} size={16} />
            </button>
            <button className="btn ghost" style={{ transform: 'scaleX(-1)' }} onClick={() => {
              const idx = clips.indexOf(currentClip);
              if (idx < clips.length - 1) {
                let t = 0;
                for (let i = 0; i <= idx; i++) t += clips[i].end - clips[i].start;
                setCursor(t);
              }
            }}><Icon name="back" /></button>
          </div>

          <div className="card">
            <div className="eyebrow" style={{ marginBottom: 6 }}>当前片段</div>
            <div style={{ fontSize: 13, fontWeight: 500, marginBottom: 6 }}>{currentClip.hook || `C${clips.indexOf(currentClip) + 1}`}</div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <span className="chip mono">{fmtTime(currentClip.start)} → {fmtTime(currentClip.end)}</span>
              <span className="chip" style={{
                color: roleInfo.color, background: roleInfo.bg, borderColor: 'transparent',
              }}>{roleInfo.label}</span>
              {currentClip.score > 0 && (
                <span className="chip" style={{ color: 'var(--accent)' }}>★ {currentClip.score}/10</span>
              )}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}>
          <div style={{ padding: '12px 22px', borderBottom: '1px solid var(--line)', display: 'flex', alignItems: 'center', gap: 14 }}>
            <div className="h3">成片时间轴</div>
            <span className="mono dim" style={{ fontSize: 11 }}>{cursor.toFixed(1)}s / {totalOut.toFixed(1)}s</span>
            <div style={{ flex: 1 }} />
            <div className="seg">
              <button className={rate === 0.5 ? 'on' : ''} onClick={() => setRate(0.5)}>0.5x</button>
              <button className={rate === 1 ? 'on' : ''} onClick={() => setRate(1)}>1x</button>
              <button className={rate === 2 ? 'on' : ''} onClick={() => setRate(2)}>2x</button>
            </div>
          </div>

          <div className="scroll" style={{ flex: 1, overflow: 'auto', padding: 22 }}>
            <div style={{ position: 'relative', paddingTop: 20, marginBottom: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10 }} className="dim mono">
                {[0, 0.2, 0.4, 0.6, 0.8, 1].map((f) => <span key={f}>{(totalOut * f).toFixed(0)}s</span>)}
              </div>
              <div style={{
                position: 'absolute', top: 0, left: `${(cursor / Math.max(totalOut, 0.01)) * 100}%`,
                bottom: -8, width: 2, background: 'var(--accent)', zIndex: 5,
              }}>
                <div style={{
                  position: 'absolute', top: -4, left: -5, width: 12, height: 12,
                  background: 'var(--accent)', transform: 'rotate(45deg)', borderRadius: 2,
                }} />
              </div>
            </div>

            <TimelineTrack label="视频" height={52}>
              {(() => {
                let left = 0;
                return clips.map((c, i) => {
                  const width = ((c.end - c.start) / Math.max(totalOut, 0.01)) * 100;
                  const l = left; left += width;
                  return (
                    <div key={c.id} style={{
                      position: 'absolute', top: 3, bottom: 3, left: `${l}%`, width: `${width}%`,
                      border: i === clips.indexOf(currentClip) ? '1.5px solid var(--accent)' : '1px solid var(--line-strong)',
                      borderRadius: 4, overflow: 'hidden', display: 'flex', gap: 1,
                    }}>
                      {thumbs.length > 0 && [...Array(Math.max(2, Math.floor(width / 3)))].map((_, j) => (
                        <div key={j} style={{
                          flex: 1, backgroundImage: `url(${asset(thumbs[(i + j) % thumbs.length])})`,
                          backgroundSize: 'cover', backgroundPosition: 'center',
                        }} />
                      ))}
                      <div style={{ position: 'absolute', top: 2, left: 4, fontSize: 9, color: '#fff', textShadow: '0 1px 2px #000' }} className="mono">C{i + 1}</div>
                    </div>
                  );
                });
              })()}
            </TimelineTrack>

            <TimelineTrack label="字幕" sub={`${clips.reduce((s, c) => s + c.sentences.length, 0)} 句`} height={24}>
              {(() => {
                let left = 0;
                return clips.flatMap((c, ci) => {
                  const width = ((c.end - c.start) / Math.max(totalOut, 0.01)) * 100;
                  const l = left; left += width;
                  return c.sentences.map((si, siIdx) => {
                    const s = asr[si];
                    if (!s) return null;
                    const relStart = (s.t - c.start);
                    const relEnd = relStart + s.d;
                    const sw = (relEnd - relStart) / Math.max(c.end - c.start, 0.01) * width;
                    const sl = l + (relStart / Math.max(c.end - c.start, 0.01)) * width;
                    return (
                      <div key={`${ci}-${siIdx}`} style={{
                        position: 'absolute', top: 4, bottom: 4,
                        left: `calc(${sl}% + 1px)`, width: `calc(${sw}% - 2px)`,
                        background: 'oklch(0.82 0.16 135 / 0.45)',
                        borderRadius: 2,
                      }} />
                    );
                  });
                });
              })()}
            </TimelineTrack>
          </div>
        </div>
      </div>
    </div>
  );
}
