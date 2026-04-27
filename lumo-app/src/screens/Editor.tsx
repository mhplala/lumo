import { Fragment, useEffect, useMemo, useState } from 'react';
import { useApp } from '../shell/AppContext';
import { Icon } from '../shell/Icon';
import { Stat } from '../components';
import { Empty } from '../components/Empty';
import { fmtTime } from '../lib/format';
import { api } from '../api/client';
import { useWSProgress } from '../api/ws';
import { roleStyle } from '../lib/roles';
import type { ASRSentence, Clip, Role } from '../api/types';

interface Group {
  items: ASRSentence[];
  origIdxs: number[];
  start: number;
  end: number;
}

export function EditorScreen() {
  const { setRoute, project } = useApp();
  const [asr, setAsr] = useState<ASRSentence[]>([]);
  const [sel, setSel] = useState<Record<number, boolean>>({});
  const [currentIdx, setCurrentIdx] = useState<number | null>(null);
  const [showOther, setShowOther] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [autoTaskId, setAutoTaskId] = useState<string | null>(null);
  const { latest: autoLatest } = useWSProgress(autoTaskId);

  // When the auto-select task finishes, reload clips and remap sel state.
  useEffect(() => {
    if (!autoTaskId || !autoLatest?.done) return;
    (async () => {
      const clips = await api.getClips(project.id || 'main').catch(() => [] as Clip[]);
      const s: Record<number, boolean> = {};
      clips.forEach((c) => {
        // Re-resolve: find ASR sentences whose timestamp falls inside each clip range.
        asr.forEach((a, i) => {
          const mid = a.t + a.d / 2;
          if (mid >= c.start && mid <= c.end) s[i] = true;
        });
      });
      setSel(s);
      setAutoTaskId(null);
    })();
  }, [autoTaskId, autoLatest?.done, project.id, asr]);

  useEffect(() => {
    const id = project.id || 'main';
    (async () => {
      const d = await api.getAsr(id);
      setAsr(d);
      const clips = await api.getClips(id).catch(() => [] as Clip[]);
      const s: Record<number, boolean> = {};
      if (clips && clips.length) {
        clips.forEach((c) => c.sentences.forEach((idx) => { s[idx] = true; }));
      } else {
        d.forEach((a, i) => { if (a.sel) s[i] = true; });
      }
      setSel(s);
      setLoaded(true);
    })();
  }, [project.id]);

  const selectedIdxs = Object.keys(sel).filter((k) => sel[+k]).map(Number).sort((a, b) => a - b);
  const selectedSents = selectedIdxs.map((i) => asr[i]).filter(Boolean);

  const groups: Group[] = useMemo(() => {
    const g: Group[] = [];
    let cur: Group | null = null;
    selectedSents.forEach((s, idx) => {
      if (!cur || s.t - cur.end > 10) {
        if (cur) g.push(cur);
        cur = { items: [s], origIdxs: [selectedIdxs[idx]], start: s.t, end: s.t + s.d };
      } else {
        cur.items.push(s);
        cur.origIdxs.push(selectedIdxs[idx]);
        cur.end = s.t + s.d;
      }
    });
    if (cur) g.push(cur);
    return g;
  }, [selectedIdxs.join(',')]);

  const totalDur = selectedSents.reduce((s, a) => s + a.d, 0);
  const fullScript = selectedSents.map((s) => s.text).join('');

  if (loaded && asr.length === 0) {
    return (
      <div className="page" style={{ padding: 0, display: 'flex', flexDirection: 'column', height: '100%' }}>
        <div style={{ padding: '14px 22px', borderBottom: '1px solid var(--line)', display: 'flex', alignItems: 'center', gap: 14 }}>
          <div>
            <div className="eyebrow">文本先行编辑器</div>
            <div className="h2">暂无 ASR 数据</div>
          </div>
        </div>
        <div style={{ padding: 40 }}>
          <Empty
            icon="text" title="还没有 ASR 转录"
            hint="需要先完成采集与 Whisper 转录，生成 transcript.jsonl。"
            action={<button className="btn primary" onClick={() => setRoute('analysis')}><Icon name="arrow" />前往分析</button>}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="page" style={{ padding: 0, display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div style={{ padding: '14px 22px', borderBottom: '1px solid var(--line)', display: 'flex', alignItems: 'center', gap: 14, flexShrink: 0 }}>
        <div>
          <div className="eyebrow">文本先行编辑器 · Hero</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="h2">{project.productPicked || project.title || 'Lumo'}</div>
            {project.productPicked && <span className="chip ok"><span className="dot" />已锁定产品线</span>}
          </div>
        </div>
        <div style={{ flex: 1 }} />
        <div className="card" style={{ padding: '6px 14px', display: 'flex', gap: 18 }}>
          <Stat v={selectedSents.length} u="句" l="已选" />
          <Stat v={groups.length} u="段" l="片段" />
          <Stat v={totalDur.toFixed(1)} u="s" l="成片预计" accent />
          <Stat v={fullScript.length} u="字" l="总字数" />
        </div>
        {autoTaskId && !autoLatest?.done && (
          <span className="chip run" style={{ marginRight: 4 }}>
            <span className="dot" />AI {Math.round((autoLatest?.pct ?? 0) * 100)}%
          </span>
        )}
        <button
          className="btn"
          disabled={!!autoTaskId && !autoLatest?.done}
          title="用 Qwen3-Omni 把 ASR 句子整合成通顺叙事，选出 35-50s 种草短视频"
          onClick={async () => {
            try {
              const r = await api.startAutoSelect(project.id || 'main');
              setAutoTaskId(r.task_id);
            } catch (e) {
              alert('AI 选句启动失败: ' + String(e));
            }
          }}
        ><Icon name="sparkle" />AI 选句</button>
        <button className="btn primary" onClick={async () => {
          const clips: Clip[] = groups.map((g, idx) => {
            const firstRole = (g.items[0]?.role || 'hook') as Role;
            return {
              id: 'c' + idx,
              role: firstRole,
              start: g.start,
              end: g.end,
              hook: g.items[0].text.slice(0, 24),
              score: 0,
              sentences: g.origIdxs,
            };
          });
          try { await api.saveClips(project.id || 'main', clips); } catch { /* backend may be offline */ }
          setRoute('timeline');
        }}>
          生成预览 <Icon name="arrow" />
        </button>
      </div>

      <div style={{ flex: 1, display: 'grid', gridTemplateColumns: '1fr 380px', minHeight: 0 }}>
        <div style={{ display: 'flex', flexDirection: 'column', minHeight: 0, borderRight: '1px solid var(--line)' }}>
          <div style={{ padding: '10px 22px', display: 'flex', alignItems: 'center', gap: 10, borderBottom: '1px solid var(--line)' }}>
            <div className="h3">ASR 逐句 · {asr.length} 句</div>
            <span className="chip mono dim">Whisper</span>
            <div style={{ flex: 1 }} />
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 11.5 }}>
              <input type="checkbox" checked={showOther} onChange={(e) => setShowOther(e.target.checked)} id="so" />
              <label htmlFor="so" className="dim">显示全部句子</label>
            </div>
          </div>

          <div className="scroll" style={{ flex: 1, overflow: 'auto', padding: '8px 14px' }}>
            {asr.map((a, i) => {
              const isSel = !!sel[i];
              if (!showOther && !isSel) return null;
              const rs = a.role ? roleStyle[a.role] : null;
              return (
                <div key={i}
                  onClick={() => { setSel({ ...sel, [i]: !isSel }); setCurrentIdx(i); }}
                  style={{
                    display: 'flex', gap: 10, padding: '9px 8px', borderRadius: 6,
                    background: i === currentIdx ? 'var(--bg-3)' : 'transparent',
                    cursor: 'pointer', alignItems: 'flex-start',
                    borderLeft: isSel ? `3px solid ${rs?.color || 'var(--accent)'}` : '3px solid transparent',
                    marginBottom: 2,
                  }}>
                  <div style={{
                    width: 16, height: 16, borderRadius: 4, flexShrink: 0, marginTop: 2,
                    border: `1.5px solid ${isSel ? (rs?.color || 'var(--accent)') : 'var(--line-strong)'}`,
                    background: isSel ? (rs?.color || 'var(--accent)') : 'transparent',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}>
                    {isSel && <Icon name="check" size={10} />}
                  </div>
                  <div style={{ width: 70, flexShrink: 0 }}>
                    <div className="mono" style={{ fontSize: 11, color: isSel ? 'var(--ink)' : 'var(--ink-3)' }}>{fmtTime(a.t)}</div>
                    <div className="mono dim" style={{ fontSize: 10 }}>+{a.d.toFixed(1)}s</div>
                  </div>
                  <div style={{ flex: 1, fontSize: 13, lineHeight: 1.55, color: isSel ? 'var(--ink)' : 'var(--ink-2)' }}>
                    {a.text}
                  </div>
                  {rs && (
                    <span style={{
                      background: rs.bg, color: rs.color,
                      padding: '1px 7px', borderRadius: 999, fontSize: 10.5, height: 18,
                      display: 'flex', alignItems: 'center', flexShrink: 0,
                    }}>{rs.label}</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', minHeight: 0, background: 'var(--bg-2)' }}>
          <div style={{ padding: '10px 20px', display: 'flex', alignItems: 'center', gap: 10, borderBottom: '1px solid var(--line)' }}>
            <div className="h3">脚本预览</div>
            <span className="chip ok mono">{totalDur.toFixed(1)}s · {groups.length} 段</span>
          </div>

          <div className="scroll" style={{ flex: 1, overflow: 'auto', padding: '14px 20px' }}>
            {selectedSents.length === 0 ? (
              <div className="dim" style={{ fontSize: 12, padding: 20, textAlign: 'center' }}>
                勾选左侧句子来构建脚本
              </div>
            ) : (
              <>
                <div className="eyebrow" style={{ marginBottom: 6 }}>拼接后通顺度</div>
                <div style={{ padding: 14, background: 'var(--bg-3)', borderRadius: 8, border: '1px solid var(--line)', marginBottom: 14 }}>
                  <div style={{ fontSize: 13.5, lineHeight: 1.7, color: 'var(--ink)' }}>
                    {groups.map((g, gi) => (
                      <Fragment key={gi}>
                        {g.items.map((s, si) => {
                          const rs = s.role ? roleStyle[s.role] : null;
                          return (
                            <span key={si} style={{
                              background: rs?.bg, color: rs?.color,
                              borderRadius: 3, padding: '1px 2px',
                            }}>{s.text}</span>
                          );
                        })}
                        {gi < groups.length - 1 && (
                          <span className="dim mono" style={{ fontSize: 10.5, padding: '0 4px' }}>
                            {` ⌁ 切换 ${(groups[gi + 1].start - g.end).toFixed(1)}s ⌁ `}
                          </span>
                        )}
                      </Fragment>
                    ))}
                  </div>
                </div>

                <div className="eyebrow" style={{ marginBottom: 6 }}>自动分组 · 按连续性</div>
                {groups.map((g, i) => {
                  const firstRole = g.items[0]?.role;
                  const rs = firstRole ? roleStyle[firstRole] : null;
                  return (
                    <div key={i} className="card" style={{ padding: 10, marginBottom: 6, background: 'var(--bg)', borderColor: 'var(--line)' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                        <div className="mono dim" style={{ fontSize: 10 }}>C{(i + 1).toString().padStart(2, '0')}</div>
                        {rs && (
                          <span style={{
                            background: rs.bg, color: rs.color,
                            padding: '1px 7px', borderRadius: 999, fontSize: 10.5, height: 18,
                            display: 'flex', alignItems: 'center',
                          }}>{rs.label}</span>
                        )}
                        <span className="mono" style={{ fontSize: 11, marginLeft: 'auto' }}>{fmtTime(g.start)} → {fmtTime(g.end)}</span>
                        <span className="mono" style={{ fontSize: 11, color: 'var(--accent)' }}>{(g.end - g.start).toFixed(1)}s</span>
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--ink-2)', lineHeight: 1.5 }}>
                        {g.items.map((s) => s.text).join('')}
                      </div>
                    </div>
                  );
                })}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
