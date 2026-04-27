import { useEffect, useState } from 'react';
import { useApp } from '../shell/AppContext';
import { Icon } from '../shell/Icon';
import { Chip, PageHeader } from '../components';
import { Empty } from '../components/Empty';
import { api } from '../api/client';
import { asset } from '../lib/asset';
import type { ProjectCard } from '../api/types';

type Filter = 'all' | 'ready' | 'eval' | 'capture' | 'analyze' | 'draft';

export function ProjectsScreen() {
  const { setRoute } = useApp();
  const [filter, setFilter] = useState<Filter>('all');
  const [projects, setProjects] = useState<ProjectCard[] | null>(null);

  useEffect(() => { api.listProjects().then(setProjects); }, []);

  const list = (projects ?? []).filter((p) => (filter === 'all' ? true : p.status === filter));
  const counts: Record<Filter, number> = { all: 0, ready: 0, eval: 0, capture: 0, analyze: 0, draft: 0 };
  (projects ?? []).forEach((p) => { counts.all += 1; counts[p.status] = (counts[p.status] ?? 0) + 1; });
  const filters: Array<[Filter, string]> = [
    ['all', '全部'], ['ready', '已出片'], ['eval', '待评测'],
    ['analyze', '分析中'], ['capture', '采集中'], ['draft', '草稿'],
  ];

  return (
    <div className="page"><div className="page-inner">
      <PageHeader
        eyebrow={`Workspace · ${counts.all} project${counts.all === 1 ? '' : 's'}`}
        title="项目"
        meta="所有直播切片任务，从采集到导出的全流程记录。"
        actions={<>
          <button className="btn primary" onClick={() => setRoute('new')}><Icon name="plus" />新建任务</button>
        </>}
      />

      {projects === null ? (
        <Empty icon="clock" title="加载中…" hint="正在扫描工作区" />
      ) : projects.length === 0 ? (
        <Empty
          icon="plus" title="还没有项目"
          hint="从一场直播 URL 或本地视频开始。"
          action={<button className="btn primary" onClick={() => setRoute('new')}><Icon name="plus" />新建任务</button>}
        />
      ) : (
        <>
          <div style={{ display: 'flex', gap: 6, marginBottom: 16 }}>
            {filters.map(([k, l]) => (
              <button key={k}
                onClick={() => setFilter(k)}
                className={`btn ${filter === k ? '' : 'ghost'}`}
                style={{ height: 26, fontSize: 12 }}>
                {l} <span className="dim num" style={{ marginLeft: 4 }}>{counts[k] ?? 0}</span>
              </button>
            ))}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 14 }}>
            {list.map((p) => (
              <div key={p.id} className="card elev"
                style={{ padding: 0, cursor: 'pointer', overflow: 'hidden' }}
                onClick={() => (p.status === 'ready' ? setRoute('editor') : setRoute('capture'))}>
                <div style={{ aspectRatio: '16/9', background: '#000', position: 'relative', overflow: 'hidden' }}>
                  {p.cover && <img src={asset(p.cover)} style={{ width: '100%', height: '100%', objectFit: 'cover', opacity: 0.75 }} />}
                  <div style={{ position: 'absolute', top: 10, left: 10 }}>
                    <Chip kind={p.kind === '带货' ? 'ok' : p.kind === '娱乐' ? 'warn' : 'neutral'}>{p.kind}</Chip>
                  </div>
                  <div style={{ position: 'absolute', top: 10, right: 10 }}>
                    {p.status === 'ready' && <Chip kind="ok">已出片</Chip>}
                    {p.status === 'eval' && <Chip kind="warn">待评测</Chip>}
                    {p.status === 'capture' && <Chip kind="run">采集 {Math.round((p.progress ?? 0) * 100)}%</Chip>}
                    {p.status === 'analyze' && <Chip kind="run">分析 {Math.round((p.progress ?? 0) * 100)}%</Chip>}
                    {p.status === 'draft' && <Chip>草稿</Chip>}
                  </div>
                  {(p.status === 'capture' || p.status === 'analyze') && (
                    <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0 }}>
                      <div className="bar striped" style={{ borderRadius: 0, height: 4 }}>
                        <span style={{ width: `${(p.progress ?? 0) * 100}%` }} />
                      </div>
                    </div>
                  )}
                </div>
                <div style={{ padding: 14 }}>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 6 }}>
                    <div className="h3" style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.title}</div>
                    {p.score != null && (
                      <div className="num" style={{ fontSize: 13, fontWeight: 600, color: 'var(--accent)' }}>
                        {p.score.toFixed(1)}
                      </div>
                    )}
                  </div>
                  <div className="muted nowrap" style={{ fontSize: 11.5, display: 'flex', gap: 10 }}>
                    <span>{p.createdAt}</span>
                    <span>·</span>
                    {p.duration != null && <><span className="num">{p.duration}s 成片</span><span>·</span></>}
                    <span>{p.versions} 个版本</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div></div>
  );
}
