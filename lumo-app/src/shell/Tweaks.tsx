import { useApp } from './AppContext';
import { Icon } from './Icon';
import type { AccentKey } from '../api/types';

const SWATCHES: Array<[AccentKey, string]> = [
  ['lumo', 'oklch(0.82 0.16 135)'],
  ['cyan', 'oklch(0.78 0.14 210)'],
  ['mauve', 'oklch(0.72 0.14 310)'],
  ['amber', 'oklch(0.82 0.14 75)'],
];

export function Tweaks() {
  const {
    theme, setTheme, accent, setAccent, density, setDensity,
    showVision, setShowVision, tweaksOpen, setTweaksOpen,
  } = useApp();

  if (!tweaksOpen) {
    return (
      <button
        className="btn"
        style={{ position: 'fixed', bottom: 24, right: 24, zIndex: 100 }}
        onClick={() => setTweaksOpen(true)}
      >
        <Icon name="sparkle" /> Tweaks
      </button>
    );
  }

  return (
    <div className="tweaks">
      <div style={{ display: 'flex', alignItems: 'center', marginBottom: 10 }}>
        <h4 style={{ margin: 0 }}>Tweaks</h4>
        <button className="btn ghost tiny" style={{ marginLeft: 'auto' }} onClick={() => setTweaksOpen(false)}>
          <Icon name="close" size={11} />
        </button>
      </div>
      <div className="tweak-row">
        <span>主题</span>
        <div className="seg">
          <button className={theme === 'dark' ? 'on' : ''} onClick={() => setTheme('dark')}>暗</button>
          <button className={theme === 'light' ? 'on' : ''} onClick={() => setTheme('light')}>亮</button>
        </div>
      </div>
      <div className="tweak-row">
        <span>主色调</span>
        <div className="swatches">
          {SWATCHES.map(([k, c]) => (
            <button key={k} className={accent === k ? 'on' : ''} style={{ background: c }} onClick={() => setAccent(k)} />
          ))}
        </div>
      </div>
      <div className="tweak-row">
        <span>密度</span>
        <div className="seg">
          <button className={density === 'cozy' ? 'on' : ''} onClick={() => setDensity('cozy')}>舒适</button>
          <button className={density === 'compact' ? 'on' : ''} onClick={() => setDensity('compact')}>紧凑</button>
        </div>
      </div>
      <div className="tweak-row">
        <span>视觉描述轨</span>
        <div className="seg">
          <button className={showVision ? 'on' : ''} onClick={() => setShowVision(true)}>显示</button>
          <button className={!showVision ? 'on' : ''} onClick={() => setShowVision(false)}>隐藏</button>
        </div>
      </div>
      <div style={{ fontSize: 10.5, color: 'var(--ink-4)', marginTop: 10, paddingTop: 10, borderTop: '1px solid var(--line)' }}>
        <span className="kbd">T</span> 切换主题 · <span className="kbd">⌘,</span> 切换此面板
      </div>
    </div>
  );
}
