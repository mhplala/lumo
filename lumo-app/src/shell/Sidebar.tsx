import { Fragment } from 'react';
import { useApp } from './AppContext';
import { Icon, type IconName } from './Icon';
import type { Route } from '../api/types';

interface NavItem { id: Route; label: string; icon: IconName; count?: number; badge?: 'hero' }
interface NavGroup { group: string; items: NavItem[] }

const NAV: NavGroup[] = [
  { group: 'Workspace', items: [
    { id: 'projects', label: '项目', icon: 'projects', count: 12 },
    { id: 'new', label: '新建任务', icon: 'plus' },
    { id: 'queue', label: '任务队列', icon: 'queue', count: 2 },
  ]},
  { group: 'Current project', items: [
    { id: 'capture', label: '采集', icon: 'globe' },
    { id: 'analysis', label: '分析时间轴', icon: 'waves' },
    { id: 'structure', label: '结构总览', icon: 'struct' },
    { id: 'editor', label: '文本编辑器', icon: 'text', badge: 'hero' },
    { id: 'timeline', label: '剪辑预览', icon: 'timeline' },
    { id: 'package', label: '包装编辑器', icon: 'package' },
    { id: 'export', label: '导出 & 版本', icon: 'export', count: 3 },
    { id: 'eval', label: '评测报告', icon: 'chart' },
  ]},
  { group: 'System', items: [
    { id: 'settings', label: '设置', icon: 'gear' },
  ]},
];

export function Sidebar() {
  const { route, setRoute, project } = useApp();
  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-mark"/>
        <div>
          <div className="brand-name">Lumo</div>
          <div className="dim" style={{ fontSize: 10.5, whiteSpace: 'nowrap' }}>v0.8 · 文本先行</div>
        </div>
      </div>
      {NAV.map((group) => (
        <Fragment key={group.group}>
          <div className="sidebar-section">
            {group.group === 'Current project' ? project.title : group.group}
          </div>
          <nav className="sidebar-nav">
            {group.items.map((item) => (
              <div
                key={item.id}
                className={`nav-item ${route === item.id ? 'active' : ''}`}
                onClick={() => setRoute(item.id)}
              >
                <span className="icon"><Icon name={item.icon} /></span>
                <span>{item.label}</span>
                {item.count != null && <span className="nav-count">{item.count}</span>}
                {item.badge === 'hero' && <span className="nav-count" style={{ color: 'var(--accent)' }}>·</span>}
              </div>
            ))}
          </nav>
        </Fragment>
      ))}
      <div className="sidebar-footer">
        <div className="avatar">YX</div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 12, fontWeight: 500 }}>余萧</div>
          <div className="dim mono" style={{ fontSize: 10.5 }}>Pro · 本地模型</div>
        </div>
        <span className="icon" style={{ color: 'var(--ink-3)', cursor: 'pointer' }} onClick={() => setRoute('settings')}>
          <Icon name="gear" />
        </span>
      </div>
    </aside>
  );
}
