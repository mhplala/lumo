import { useMemo } from 'react';
import { AppProvider, useApp } from './shell/AppContext';
import { Sidebar } from './shell/Sidebar';
import { Titlebar } from './shell/Titlebar';
import { Tweaks } from './shell/Tweaks';
import { Icon } from './shell/Icon';
import type { Route } from './api/types';

import { ProjectsScreen } from './screens/Projects';
import { NewTaskScreen } from './screens/NewTask';
import { QueueScreen } from './screens/Queue';
import { CaptureScreen } from './screens/Capture';
import { AnalysisScreen } from './screens/Analysis';
import { StructureScreen } from './screens/Structure';
import { EditorScreen } from './screens/Editor';
import { TimelineScreen } from './screens/Timeline';
import { PackageScreen } from './screens/Package';
import { ExportScreen } from './screens/Export';
import { EvalScreen } from './screens/Eval';
import { SettingsScreen } from './screens/Settings';

const screenMap: Record<Route, () => JSX.Element> = {
  projects: ProjectsScreen,
  new: NewTaskScreen,
  queue: QueueScreen,
  capture: CaptureScreen,
  analysis: AnalysisScreen,
  structure: StructureScreen,
  editor: EditorScreen,
  timeline: TimelineScreen,
  package: PackageScreen,
  export: ExportScreen,
  eval: EvalScreen,
  settings: SettingsScreen,
};

const crumbMap = (title: string): Record<Route, [string, string?]> => ({
  projects: ['Workspace', '项目'],
  new: ['Workspace', '新建任务'],
  queue: ['Workspace', '任务队列'],
  capture: [title, '采集'],
  analysis: [title, '分析时间轴'],
  structure: [title, '结构总览'],
  editor: [title, '文本编辑器'],
  timeline: [title, '剪辑预览'],
  package: [title, '包装编辑器'],
  export: [title, '导出 & 版本'],
  eval: [title, '评测报告'],
  settings: ['系统', '设置'],
});

const nextMap: Partial<Record<Route, { label: string; to: Route }>> = {
  capture: { label: '分析时间轴', to: 'analysis' },
  analysis: { label: '结构总览', to: 'structure' },
  structure: { label: '文本编辑器', to: 'editor' },
  editor: { label: '剪辑预览', to: 'timeline' },
  timeline: { label: '包装编辑器', to: 'package' },
  package: { label: '导出 & 版本', to: 'export' },
  export: { label: '评测报告', to: 'eval' },
  eval: { label: '回到编辑', to: 'editor' },
};

function Shell() {
  const { route, setRoute, project, density } = useApp();
  const Screen = screenMap[route];
  const cr = useMemo(() => crumbMap(project.title)[route] ?? ['Workspace'], [route, project.title]);
  const nxt = nextMap[route];

  return (
    <div className="app-root" data-density={density}>
      <div className="mac-window">
        <Titlebar />
        <div className="main">
          <Sidebar />
          <div className="content">
            <div className="content-header">
              <div className="crumbs">
                <span>{cr[0]}</span>
                {cr[1] && <><span className="sep">/</span><span className="cur">{cr[1]}</span></>}
              </div>
              <div className="content-actions">
                <button className="btn ghost tiny"><Icon name="search" />搜索</button>
                <span className="kbd">⌘K</span>
                {nxt && (
                  <>
                    <div style={{ width: 1, height: 18, background: 'var(--line)', margin: '0 4px' }} />
                    <span className="dim" style={{ fontSize: 11 }}>下一步</span>
                    <button className="btn tiny" onClick={() => setRoute(nxt.to)}>
                      {nxt.label}<Icon name="arrow" size={11} />
                    </button>
                  </>
                )}
              </div>
            </div>
            <Screen />
          </div>
        </div>
      </div>
      <Tweaks />
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <Shell />
    </AppProvider>
  );
}
