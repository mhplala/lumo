import { useEffect, useState } from 'react';
import { Icon } from '../shell/Icon';
import { Chip, PageHeader } from '../components';
import { Empty } from '../components/Empty';
import { useApp } from '../shell/AppContext';
import { api } from '../api/client';
import { useWSProgress } from '../api/ws';
import type { EvalReport } from '../api/types';

export function EvalScreen() {
  const { project, setRoute } = useApp();
  const [e, setEval] = useState<EvalReport | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [taskId, setTaskId] = useState<string | null>(null);
  const [checked, setChecked] = useState<Record<number, boolean>>({});
  const { latest } = useWSProgress(taskId);

  useEffect(() => {
    api.getEval(project.id || 'main').then((d) => { setEval(d); setLoaded(true); });
  }, [project.id]);

  const dims: Array<[string, string]> = [
    ['hook_power', '钩子力'], ['info_density', '信息密度'], ['production', '制作'],
    ['pacing', '节奏'], ['trust_building', '信任感'], ['call_to_action', 'CTA'],
  ];
  const cx = 140, cy = 140, r = 100;
  const N = dims.length;

  if (loaded && (!e || !e.round)) {
    return (
      <div className="page"><div className="page-inner">
        <PageHeader eyebrow="评测" title="暂无评测报告" />
        <Empty
          icon="chart" title="还没有评测数据"
          hint="运行 harness 循环后会生成 eval_v*.json。"
          action={<button className="btn primary" onClick={async () => {
            const r = await api.startHarness(project.id || 'main').catch(() => null);
            if (r) setTaskId(r.task_id);
          }}><Icon name="sparkle" />启动 harness 循环</button>}
        />
        {taskId && latest && (
          <div className="card" style={{ marginTop: 14, padding: 12 }}>
            <div className="eyebrow" style={{ marginBottom: 6 }}>Harness 进度</div>
            <div className="bar"><span style={{ width: `${(latest.pct ?? 0) * 100}%` }} /></div>
            <div className="mono dim" style={{ fontSize: 11, marginTop: 6 }}>{latest.log ?? ''}</div>
          </div>
        )}
      </div></div>
    );
  }

  if (!e) {
    return <div className="page"><div className="page-inner"><Empty icon="clock" title="加载中…" /></div></div>;
  }

  const points = dims.map((d, i) => {
    const v = e.scores[d[0]] ?? 0;
    const angle = (i / N) * Math.PI * 2 - Math.PI / 2;
    return [cx + Math.cos(angle) * r * (v / 10), cy + Math.sin(angle) * r * (v / 10), angle, v] as const;
  });

  const kindMap: Record<string, { color: string; label: string }> = {
    replace: { color: 'var(--warn)', label: '替换' },
    add_more: { color: 'var(--info)', label: '补充' },
    reorder: { color: 'oklch(0.72 0.14 310)', label: '重排' },
    remove: { color: 'var(--danger)', label: '删除' },
  };

  const applySelected = async () => {
    const ids = Object.keys(checked).filter((k) => checked[+k]).map(Number);
    const r = await api.applyActions(project.id || 'main', ids).catch(() => null);
    if (r) setTaskId(r.task_id);
  };

  return (
    <div className="page"><div className="page-inner">
      <PageHeader
        eyebrow={`第 ${e.round} 轮评测`}
        title="评测报告"
        meta="Qwen-Omni 以「资深抖音运营」视角审核本版成片，给出 6 维度评分和可执行建议。"
        actions={<>
          <button className="btn" onClick={() => setRoute('export')}><Icon name="eye" />查看成片</button>
          <button className="btn primary" onClick={applySelected}>
            <Icon name="sparkle" />应用建议
          </button>
        </>}
      />

      {taskId && latest && !latest.done && (
        <div className="card" style={{ marginBottom: 14, padding: 12, background: 'var(--accent-soft)' }}>
          <div className="eyebrow" style={{ marginBottom: 6 }}>正在执行</div>
          <div className="bar"><span style={{ width: `${(latest.pct ?? 0) * 100}%` }} /></div>
          <div className="mono dim" style={{ fontSize: 11, marginTop: 6 }}>{latest.log ?? ''}</div>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.2fr', gap: 14, marginBottom: 14 }}>
        <div className="card" style={{ padding: 20 }}>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10, marginBottom: 16 }}>
            <div className="num" style={{ fontSize: 52, fontWeight: 700, color: 'var(--accent)', lineHeight: 1 }}>{e.overall.toFixed(1)}</div>
            <div style={{ paddingBottom: 8 }}>
              <div className="dim" style={{ fontSize: 11 }}>综合评分 / 10</div>
              <Chip kind={e.verdict === 'pass' ? 'ok' : 'warn'}>
                {e.verdict === 'pass' ? '通过' : e.verdict === 'redo' ? '重做' : '需要微调'}
              </Chip>
            </div>
          </div>
          <svg width="280" height="280" style={{ margin: '0 auto', display: 'block' }} viewBox="0 0 280 280">
            {[0.2, 0.4, 0.6, 0.8, 1].map((f) => (
              <polygon key={f}
                points={dims.map((_, i) => {
                  const angle = (i / N) * Math.PI * 2 - Math.PI / 2;
                  return `${cx + Math.cos(angle) * r * f},${cy + Math.sin(angle) * r * f}`;
                }).join(' ')}
                fill="none" stroke="var(--line)" strokeWidth={0.5}
              />
            ))}
            {dims.map((_, i) => {
              const angle = (i / N) * Math.PI * 2 - Math.PI / 2;
              return (
                <line key={i}
                  x1={cx} y1={cy}
                  x2={cx + Math.cos(angle) * r} y2={cy + Math.sin(angle) * r}
                  stroke="var(--line)" strokeWidth={0.5}
                />
              );
            })}
            <polygon
              points={points.map((p) => `${p[0]},${p[1]}`).join(' ')}
              fill="oklch(0.82 0.16 135 / 0.25)" stroke="oklch(0.82 0.16 135)" strokeWidth={1.5}
            />
            {points.map((p, i) => (
              <circle key={i} cx={p[0]} cy={p[1]} r={3} fill="oklch(0.82 0.16 135)" />
            ))}
            {dims.map((d, i) => {
              const angle = (i / N) * Math.PI * 2 - Math.PI / 2;
              const lx = cx + Math.cos(angle) * (r + 22);
              const ly = cy + Math.sin(angle) * (r + 22);
              return (
                <g key={i}>
                  <text x={lx} y={ly} textAnchor="middle" dominantBaseline="middle" fontSize="11" fill="var(--ink-2)">{d[1]}</text>
                  <text x={lx} y={ly + 12} textAnchor="middle" dominantBaseline="middle"
                    fontSize="10" fill="var(--accent)" className="mono" fontWeight="600">
                    {e.scores[d[0]] ?? 0}
                  </text>
                </g>
              );
            })}
          </svg>
          {e.oneLine && (
            <div style={{ textAlign: 'center', fontStyle: 'italic', color: 'var(--ink-2)', fontSize: 12.5, marginTop: 8, padding: '0 20px' }}>
              「{e.oneLine}」
            </div>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="card">
            <div className="eyebrow" style={{ marginBottom: 10, color: 'var(--accent)' }}>优点 · Strengths</div>
            {e.strengths.length === 0 ? (
              <div className="dim" style={{ fontSize: 12 }}>无</div>
            ) : e.strengths.map((s, i) => (
              <div key={i} style={{ display: 'flex', gap: 10, padding: '6px 0', fontSize: 12.5, lineHeight: 1.55 }}>
                <span style={{ color: 'var(--accent)', fontWeight: 600 }}>+</span>
                <span>{s}</span>
              </div>
            ))}
          </div>
          <div className="card">
            <div className="eyebrow" style={{ marginBottom: 10, color: 'var(--warn)' }}>问题 · Weaknesses</div>
            {e.weaknesses.length === 0 ? (
              <div className="dim" style={{ fontSize: 12 }}>无</div>
            ) : e.weaknesses.map((w, i) => (
              <div key={i} style={{ display: 'flex', gap: 10, padding: '6px 0', fontSize: 12.5, lineHeight: 1.55 }}>
                <span style={{ color: 'var(--warn)', fontWeight: 600 }}>—</span>
                <span>{w}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="card" style={{ padding: 18 }}>
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: 12 }}>
          <div className="h2">建议动作 · {e.actions.length} 项</div>
          <div style={{ flex: 1 }} />
          <button className="btn tiny" onClick={() => {
            const all: Record<number, boolean> = {};
            e.actions.forEach((_, i) => { all[i] = true; });
            setChecked(all);
          }}>全选</button>
          <button className="btn tiny primary" style={{ marginLeft: 6 }} onClick={applySelected}>
            <Icon name="sparkle" />应用并重剪
          </button>
        </div>
        {e.actions.length === 0 ? (
          <div className="dim" style={{ fontSize: 12, padding: 10 }}>无建议动作</div>
        ) : e.actions.map((a, i) => {
          const k = kindMap[a.kind] ?? { color: 'var(--ink-3)', label: a.kind };
          return (
            <div key={i} style={{
              padding: 14,
              borderTop: '1px solid var(--line)',
              display: 'flex', gap: 14, alignItems: 'flex-start',
            }}>
              <input type="checkbox" checked={!!checked[i]}
                onChange={(ev) => setChecked({ ...checked, [i]: ev.target.checked })}
                style={{ marginTop: 3, accentColor: 'var(--accent)' }} />
              <span className="chip" style={{ background: `${k.color}14`, color: k.color, borderColor: 'transparent' }}>{k.label}</span>
              <div className="mono" style={{ fontSize: 11, color: 'var(--ink-2)', padding: '2px 6px', background: 'var(--bg-3)', borderRadius: 4 }}>{a.target}</div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 12.5, lineHeight: 1.5 }}>{a.reason}</div>
                {a.suggest && <div className="dim" style={{ fontSize: 11, marginTop: 3 }}>→ {a.suggest}</div>}
              </div>
            </div>
          );
        })}
      </div>
    </div></div>
  );
}
