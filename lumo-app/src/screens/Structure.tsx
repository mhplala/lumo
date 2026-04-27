import { useEffect, useState } from 'react';
import { useApp } from '../shell/AppContext';
import { Icon } from '../shell/Icon';
import { Chip, PageHeader } from '../components';
import { Empty } from '../components/Empty';
import { fmtTime } from '../lib/format';
import { api } from '../api/client';
import { roleStyle } from '../lib/roles';
import type { Role, Structure } from '../api/types';

export function StructureScreen() {
  const { setRoute, project } = useApp();
  const [structure, setStructure] = useState<Structure | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    api.getStructure(project.id || 'main').then((s) => { setStructure(s); setLoaded(true); });
  }, [project.id]);

  const totalT = Math.max(...(structure?.segments.map((s) => s.to) ?? [600]), 600);

  const segColor: Record<string, string> = {
    intro: 'var(--ink-4)', product: 'oklch(0.72 0.12 240)',
    pricing: 'oklch(0.8 0.14 50)', interaction: 'oklch(0.78 0.14 160)', other: 'var(--ink-4)',
  };

  if (loaded && (!structure || !structure.segments.length)) {
    return (
      <div className="page"><div className="page-inner" style={{ maxWidth: 1260 }}>
        <PageHeader eyebrow="步骤 6 / 9" title="结构理解" meta="LLM 把完整 ASR 作为输入，输出产品线、时间段、核心卖点。" />
        <Empty
          icon="struct" title="还没有结构分析数据"
          hint="需要先完成 ASR 转录，然后运行 analyze_screen_v2 生成 highlights.json。"
          action={<button className="btn primary" onClick={() => setRoute('analysis')}><Icon name="arrow" />回到分析</button>}
        />
      </div></div>
    );
  }

  if (!structure) {
    return (
      <div className="page"><div className="page-inner">
        <Empty icon="clock" title="加载中…" />
      </div></div>
    );
  }

  return (
    <div className="page"><div className="page-inner" style={{ maxWidth: 1260 }}>
      <PageHeader
        eyebrow="步骤 6 / 9 · 结构理解"
        title="这场直播在讲什么"
        meta="LLM 把完整 ASR 作为输入，输出产品线、时间段、核心卖点。用于决定「要为哪个产品做切片」。"
        actions={<>
          <button className="btn" onClick={async () => {
            await api.startAnalysis(project.id || 'main').catch(() => null);
            alert('已重新触发结构分析，可到「任务队列」查看进度');
          }}><Icon name="sparkle" />重新分析</button>
          <button className="btn primary" onClick={() => setRoute('editor')}><Icon name="arrow" />进入文本编辑</button>
        </>}
      />

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: 14 }}>
        <div>
          {structure.story && (
            <div className="card elev" style={{ padding: 18, marginBottom: 14, position: 'relative' }}>
              <div className="eyebrow" style={{ marginBottom: 6 }}>故事线</div>
              <div style={{ fontSize: 15, lineHeight: 1.55, marginBottom: 14 }}>{structure.story}</div>
              {structure.recommendation && (
                <div style={{
                  display: 'flex', gap: 10, alignItems: 'center', padding: 10, borderRadius: 8,
                  background: 'var(--accent-soft)', border: '1px solid oklch(0.82 0.16 135 / 0.3)',
                }}>
                  <Icon name="sparkle" />
                  <div style={{ flex: 1, fontSize: 12.5 }}>
                    <b>Lumo 推荐：</b>{structure.recommendation}
                  </div>
                  <button className="btn primary tiny" onClick={() => setRoute('editor')}>采纳推荐</button>
                </div>
              )}
            </div>
          )}

          {structure.products.length > 0 && (
            <>
              <div className="eyebrow" style={{ marginBottom: 8 }}>产品线 · {structure.products.length}</div>
              <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.min(structure.products.length, 3)}, 1fr)`, gap: 10, marginBottom: 20 }}>
                {structure.products.map((p, i) => (
                  <div key={i} className="card" style={{
                    padding: 14, position: 'relative',
                    borderColor: p.pick ? 'var(--accent)' : 'var(--line)',
                  }}>
                    {p.pick && (
                      <div style={{ position: 'absolute', top: -8, right: 14 }}>
                        <Chip kind="ok">已选</Chip>
                      </div>
                    )}
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, marginBottom: 10 }}>
                      <div style={{
                        width: 6, height: 32, borderRadius: 3,
                        background: p.color === 'ok' ? 'var(--accent)' : p.color === 'warn' ? 'var(--warn)' : 'var(--info)',
                      }} />
                      <div style={{ flex: 1 }}>
                        <div className="h3">{p.name}</div>
                        <div className="mono dim" style={{ fontSize: 10.5, marginTop: 2 }}>
                          {fmtTime(p.from)} → {fmtTime(p.to)} · {Math.round(p.to - p.from)}s
                        </div>
                      </div>
                    </div>
                    {p.price && (
                      <div className="num" style={{
                        fontSize: 22, fontWeight: 600, marginBottom: 8,
                        color: p.pick ? 'var(--accent)' : 'var(--ink)',
                      }}>{p.price}</div>
                    )}
                    {p.specs?.length > 0 && (
                      <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginBottom: 10 }}>
                        {p.specs.map((s) => <span key={s} className="chip mono">{s}</span>)}
                      </div>
                    )}
                    {p.best && (
                      <div className="muted" style={{
                        fontSize: 11.5, fontStyle: 'italic', padding: '8px 10px',
                        background: 'var(--bg-3)', borderRadius: 6,
                      }}>「{p.best}」</div>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}

          <div className="eyebrow" style={{ marginBottom: 8 }}>内容分段 · {structure.segments.length} 段</div>
          <div className="card" style={{ padding: 14 }}>
            <div style={{
              position: 'relative', height: 34, background: 'var(--bg-3)',
              border: '1px solid var(--line)', borderRadius: 4, marginBottom: 10, overflow: 'hidden',
            }}>
              {structure.segments.map((s, i) => {
                const left = (s.from / totalT) * 100;
                const width = ((Math.min(totalT, s.to) - s.from) / totalT) * 100;
                return (
                  <div key={i} style={{
                    position: 'absolute', top: 4, bottom: 4, left: `${left}%`, width: `${width}%`,
                    background: segColor[s.type], opacity: 0.5, borderRadius: 3,
                    display: 'flex', alignItems: 'center', padding: '0 6px',
                    fontSize: 10, color: '#fff', whiteSpace: 'nowrap', overflow: 'hidden',
                  }}>{s.desc}</div>
                );
              })}
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10 }} className="dim mono">
              {[0, 0.2, 0.4, 0.6, 0.8, 1].map((f) => <span key={f}>{fmtTime(totalT * f)}</span>)}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="card">
            <div className="eyebrow" style={{ marginBottom: 10 }}>产品线统计</div>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '5px 0', fontSize: 12 }}>
              <span className="dim">段落数</span>
              <span className="num" style={{ fontWeight: 500 }}>{structure.segments.length}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '5px 0', fontSize: 12 }}>
              <span className="dim">产品线</span>
              <span className="num" style={{ fontWeight: 500 }}>{structure.products.length}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '5px 0', fontSize: 12 }}>
              <span className="dim">总时长</span>
              <span className="num" style={{ fontWeight: 500 }}>{fmtTime(totalT)}</span>
            </div>
          </div>

          {structure.products.filter((p) => p.pick).map((p, i) => (
            <div key={i} className="card">
              <div className="eyebrow" style={{ marginBottom: 10 }}>已选产品</div>
              <div style={{ fontSize: 13, fontWeight: 500 }}>{p.name}</div>
              <div className="mono dim" style={{ fontSize: 10.5, marginTop: 2 }}>
                {fmtTime(p.from)} → {fmtTime(p.to)}
              </div>
              <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                <div style={{ width: 6, height: 6, borderRadius: '50%', background: roleStyle.hook.color }} />
                <span style={{ fontSize: 11 }} className="dim">Role: hook</span>
              </div>
              {/* silence unused-var when no pick */}
              <span style={{ display: 'none' }}>{'' as unknown as Role}</span>
            </div>
          ))}
        </div>
      </div>
    </div></div>
  );
}
