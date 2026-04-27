import { useEffect, useState } from 'react';
import { Icon } from '../shell/Icon';
import { Chip, PageHeader } from '../components';
import { Empty } from '../components/Empty';
import { api } from '../api/client';
import type { QueueRow } from '../api/types';

export function QueueScreen() {
  const [rows, setRows] = useState<QueueRow[] | null>(null);
  useEffect(() => { api.getQueue().then(setRows); }, []);

  const running = rows?.filter((r) => r.status === 'run').length ?? 0;

  return (
    <div className="page"><div className="page-inner">
      <PageHeader
        eyebrow={`任务队列 · ${running} 个运行中`}
        title="管线任务"
        meta="本机 GPU 队列 + 远程模型队列的统一视图。重试、暂停、优先级调整都在这里。"
        actions={<button className="btn" onClick={() => api.getQueue().then(setRows)}>
          <Icon name="arrow" />刷新
        </button>}
      />
      {rows === null ? (
        <Empty icon="clock" title="加载中…" />
      ) : rows.length === 0 ? (
        <Empty icon="queue" title="队列为空" hint="启动任务后会在这里显示。" />
      ) : (
        <div className="card" style={{ padding: 0 }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{
                background: 'var(--bg-3)', fontSize: 10.5, color: 'var(--ink-3)',
                textTransform: 'uppercase', letterSpacing: '0.08em',
              }}>
                {['项目', '阶段', '进度', '耗时', '模型', '状态', ''].map((h, i) =>
                  <th key={h || i} style={{ textAlign: 'left', padding: '10px 14px', fontWeight: 600 }}>{h}</th>,
                )}
              </tr>
            </thead>
            <tbody style={{ fontSize: 12.5 }}>
              {rows.map((row, i) => (
                <tr key={i} style={{ borderTop: '1px solid var(--line)' }}>
                  <td style={{ padding: '12px 14px', fontWeight: 500 }}>{row.name}</td>
                  <td style={{ padding: '12px 14px' }}>{row.stage}</td>
                  <td style={{ padding: '12px 14px', width: 180 }}>
                    {row.status !== 'err' ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <div className="bar" style={{ flex: 1, height: 3 }}>
                          <span style={{ width: `${row.pct * 100}%` }} />
                        </div>
                        <span className="num dim" style={{ fontSize: 11 }}>{Math.round(row.pct * 100)}%</span>
                      </div>
                    ) : <span className="dim">—</span>}
                  </td>
                  <td style={{ padding: '12px 14px' }} className="mono dim">{row.time}</td>
                  <td style={{ padding: '12px 14px' }} className="mono">{row.model}</td>
                  <td style={{ padding: '12px 14px' }}>
                    {row.status === 'run' && <Chip kind="run">运行中</Chip>}
                    {row.status === 'done' && <Chip kind="ok">完成</Chip>}
                    {row.status === 'queue' && <Chip>排队</Chip>}
                    {row.status === 'err' && <Chip kind="warn">失败</Chip>}
                  </td>
                  <td style={{ padding: '12px 14px' }}>
                    <button
                      className="btn tiny ghost"
                      disabled
                      title="行级操作（取消/重试）即将上线 — 当前队列未携带 task_id"
                    ><Icon name="menu" size={11} /> 取消</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div></div>
  );
}
