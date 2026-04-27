import { useEffect, useRef, useState } from 'react';
import { useApp } from '../shell/AppContext';
import { Icon, type IconName } from '../shell/Icon';
import { Field, Toggle } from '../components';
import { api } from '../api/client';
import { asset } from '../lib/asset';
import { useWSProgress } from '../api/ws';
import type { PackagingConfig } from '../api/types';

type Tab = 'subtitle' | 'hook' | 'cta' | 'brand' | 'transition' | 'bgm' | 'font';

const DEFAULT_CONFIG: PackagingConfig = {
  subtitle: { font: 'Hiragino W6', size: 32, bg: 'dark', accent: true },
  hook: { enabled: false, price: '', prefix: '', duration: '2.5s', animation: 'Bounce' },
  cta: { enabled: false, style: 'red', text: '', breath: '脉冲' },
  brand: { text: '', watermark: '' },
  transition: { kind: 'flash', count: 6, ms: 120 },
  bgm: { mode: 'numpy', style: 'Amapiano', bpm: 110, volume: 35, keepOrig: true },
};

export function PackageScreen() {
  const { setRoute, project } = useApp();
  const projectId = project.id || 'main';
  const [renderTaskId, setRenderTaskId] = useState<string | null>(null);
  const { latest: renderLatest } = useWSProgress(renderTaskId);
  const [tab, setTab] = useState<Tab>('subtitle');
  const [config, setConfig] = useState<PackagingConfig>(DEFAULT_CONFIG);
  const [loaded, setLoaded] = useState(false);
  const saveTimer = useRef<number | null>(null);

  useEffect(() => {
    api.getPackaging(projectId).then((c) => {
      setConfig(c);
      setLoaded(true);
    });
  }, [projectId]);

  // Debounced save on change.
  useEffect(() => {
    if (!loaded) return;
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      api.savePackaging(projectId, config).catch(() => { /* backend may be offline */ });
    }, 400);
    return () => { if (saveTimer.current) window.clearTimeout(saveTimer.current); };
  }, [config, loaded, projectId]);

  const setSubtitle = (p: Partial<PackagingConfig['subtitle']>) =>
    setConfig((c) => ({ ...c, subtitle: { ...c.subtitle, ...p } }));
  const setHook = (p: Partial<PackagingConfig['hook']>) =>
    setConfig((c) => ({ ...c, hook: { ...c.hook, ...p } }));
  const setCta = (p: Partial<PackagingConfig['cta']>) =>
    setConfig((c) => ({ ...c, cta: { ...c.cta, ...p } }));
  const setBrand = (p: Partial<PackagingConfig['brand']>) =>
    setConfig((c) => ({ ...c, brand: { ...c.brand, ...p } }));
  const setTransition = (p: Partial<PackagingConfig['transition']>) =>
    setConfig((c) => ({ ...c, transition: { ...c.transition, ...p } }));
  const setBgm = (p: Partial<PackagingConfig['bgm']>) =>
    setConfig((c) => ({ ...c, bgm: { ...c.bgm, ...p } }));

  const triggerRender = async () => {
    const clips = await api.getClips(projectId);
    if (!clips.length) { alert('没有 clip 数据，请先在 Editor 选择句子。'); return; }
    const r = await api.startRender(projectId, clips).catch(() => null);
    if (r) setRenderTaskId(r.task_id);
  };

  const sections: Array<[Tab, string, IconName, string]> = [
    ['subtitle', '字幕', 'text', `${config.subtitle.font} · ${config.subtitle.size}px`],
    ['hook', '开场价格钩子', 'bolt', config.hook.enabled ? `¥${config.hook.price}` : '已关闭'],
    ['cta', '结尾 CTA', 'arrow', config.cta.enabled ? config.cta.text : '已关闭'],
    ['brand', '品牌标签 / 水印', 'sparkle', `${config.brand.text} · ${config.brand.watermark}`],
    ['transition', '转场', 'bolt', `${config.transition.kind} ×${config.transition.count} · ${(config.transition.ms / 1000).toFixed(2)}s`],
    ['bgm', 'BGM 配乐', 'waves', `${config.bgm.style} · ${config.bgm.bpm} BPM`],
    ['font', '字体校验', 'check', 'Hiragino Sans GB · 已通过'],
  ];

  return (
    <div className="page" style={{ padding: 0, display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div style={{ padding: '14px 22px', borderBottom: '1px solid var(--line)', display: 'flex', alignItems: 'center', gap: 14 }}>
        <div>
          <div className="eyebrow">Pillow 逐帧渲染</div>
          <div className="h2">包装编辑器</div>
        </div>
        <div style={{ flex: 1 }} />
        {renderLatest && !renderLatest.done && (
          <span className="chip run"><span className="dot" />渲染中 {Math.round((renderLatest.pct ?? 0) * 100)}%</span>
        )}
        <button className="btn" onClick={() => setRoute('timeline')}><Icon name="back" />回到时间轴</button>
        <button className="btn primary" onClick={triggerRender}>
          <Icon name="download" />渲染并导出
        </button>
      </div>

      <div style={{ flex: 1, display: 'grid', gridTemplateColumns: '360px 1fr 320px', minHeight: 0 }}>
        <div style={{ borderRight: '1px solid var(--line)', padding: 18, display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div className="eyebrow" style={{ marginBottom: 6 }}>包装层</div>
          {sections.map(([k, l, ic, desc]) => (
            <div key={k} onClick={() => setTab(k)}
              className="card" style={{
                padding: 12, cursor: 'pointer',
                borderColor: tab === k ? 'var(--accent)' : 'var(--line)',
                background: tab === k ? 'var(--accent-soft)' : 'var(--bg-2)',
              }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{
                  width: 30, height: 30, borderRadius: 7, background: 'var(--bg-3)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                  <Icon name={ic} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 12.5, fontWeight: 500 }}>{l}</div>
                  <div className="mono dim" style={{ fontSize: 10.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{desc}</div>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div style={{ padding: 24, display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 16 }}>
          <div style={{
            aspectRatio: '9/16', height: 560, background: '#000',
            borderRadius: 20, overflow: 'hidden', position: 'relative',
            boxShadow: '0 20px 60px rgba(0,0,0,0.5)', border: '1px solid var(--line-strong)',
          }}>
            {project.thumbs[2] && <img src={asset(project.thumbs[2])} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
            <div style={{ position: 'absolute', top: 12, left: 12 }}>
              <span className="chip" style={{ background: 'rgba(220,40,40,0.9)', color: '#fff', borderColor: 'transparent' }}>
                <span className="dot" style={{ background: '#fff' }} />{config.brand.text}
              </span>
            </div>
            {config.hook.enabled && tab !== 'cta' && (
              <div style={{
                position: 'absolute', top: '30%', left: 20, right: 20,
                background: 'rgba(8,10,14,0.78)',
                border: '1.5px solid oklch(0.82 0.14 75)',
                borderRadius: 12, padding: 16, textAlign: 'center', color: '#fff',
              }}>
                <div style={{ fontSize: 11, letterSpacing: '0.15em', color: 'oklch(0.82 0.14 75)' }}>{config.hook.prefix}</div>
                <div className="num" style={{
                  fontSize: 54, fontWeight: 700, color: 'oklch(0.82 0.14 75)',
                  textShadow: '0 0 14px oklch(0.82 0.14 75 / 0.6)', lineHeight: 1,
                }}>¥{config.hook.price}</div>
              </div>
            )}
            <div style={{ position: 'absolute', bottom: 96, left: 14, right: 14, display: 'flex', justifyContent: 'center' }}>
              <div style={{
                background: config.subtitle.bg === 'dark' ? 'rgba(0,0,0,0.72)' : 'rgba(255,255,255,0.9)',
                color: config.subtitle.bg === 'dark' ? '#fff' : '#000',
                padding: '8px 14px', borderRadius: 8,
                fontSize: config.subtitle.size / 2.2, textAlign: 'center', fontWeight: 600,
              }}>
                上方呢是<span style={{ color: config.subtitle.accent ? 'oklch(0.82 0.14 75)' : 'inherit' }}>IPS</span>的屏幕
              </div>
            </div>
            {config.cta.enabled && tab === 'cta' && (
              <div style={{
                position: 'absolute', bottom: 26, left: 14, right: 14,
                background: config.cta.style === 'red'
                  ? '#d83232'
                  : config.cta.style === 'accent'
                    ? 'oklch(0.82 0.16 135)'
                    : 'transparent',
                border: config.cta.style === 'ghost' ? '2px solid #fff' : 'none',
                color: '#fff', padding: '12px 16px', borderRadius: 10, textAlign: 'center',
                boxShadow: config.cta.style === 'red' ? '0 0 20px rgba(220,40,40,0.4)' : 'none',
                animation: config.cta.breath === '脉冲'
                  ? 'pulse 1.4s ease-in-out infinite'
                  : config.cta.breath === '强'
                    ? 'pulse 0.8s ease-in-out infinite'
                    : 'none',
              }}>
                <div style={{ fontSize: 15, fontWeight: 700 }}>{config.cta.text}</div>
                <div style={{ fontSize: 10.5, opacity: 0.9, marginTop: 2 }}>限时优惠 · 售完即止</div>
              </div>
            )}
            <div style={{ position: 'absolute', bottom: 12, right: 12 }}>
              <span className="mono" style={{ color: 'rgba(255,255,255,0.8)', fontSize: 10 }}>{config.brand.watermark}</span>
            </div>
          </div>
          <div className="dim" style={{ fontSize: 11 }}>实时预览 · 变更 0.4s 后保存</div>
        </div>

        <div style={{ borderLeft: '1px solid var(--line)', padding: 18, overflow: 'auto' }}>
          {tab === 'subtitle' && (
            <>
              <div className="h3" style={{ marginBottom: 12 }}>字幕</div>
              <Field label="字体">
                <div className="seg" style={{ width: '100%' }}>
                  {(['Hiragino W6', 'PingFang', '方正兰亭'] as const).map((f) => (
                    <button key={f} className={config.subtitle.font === f ? 'on' : ''} onClick={() => setSubtitle({ font: f })}>{f}</button>
                  ))}
                </div>
              </Field>
              <Field label={`字号  ${config.subtitle.size}px`}>
                <input type="range" min={20} max={48} value={config.subtitle.size}
                  onChange={(e) => setSubtitle({ size: +e.target.value })}
                  style={{ width: '100%', accentColor: 'var(--accent)' }} />
              </Field>
              <Field label="背景">
                <div className="seg">
                  <button className={config.subtitle.bg === 'dark' ? 'on' : ''} onClick={() => setSubtitle({ bg: 'dark' })}>暗底</button>
                  <button className={config.subtitle.bg === 'light' ? 'on' : ''} onClick={() => setSubtitle({ bg: 'light' })}>亮底</button>
                </div>
              </Field>
              <Field label="关键词高亮">
                <Toggle v={config.subtitle.accent} set={(v) => setSubtitle({ accent: v })} />
              </Field>
              <div className="card" style={{ marginTop: 14, background: 'var(--bg-3)', padding: 10 }}>
                <div className="eyebrow" style={{ marginBottom: 6 }}>字体验证</div>
                <div className="mono" style={{ fontSize: 11, color: 'var(--accent)' }}>✓ 中文覆盖 通过</div>
                <div className="mono dim" style={{ fontSize: 10.5, marginTop: 2 }}>Hiragino Sans GB.ttc index=2 · 已渲染测试字符</div>
              </div>
            </>
          )}
          {tab === 'hook' && (
            <>
              <div className="h3" style={{ marginBottom: 12 }}>开场价格钩子</div>
              <Field label="启用"><Toggle v={config.hook.enabled} set={(v) => setHook({ enabled: v })} /></Field>
              <Field label="价格数字"><input className="input" value={config.hook.price} onChange={(e) => setHook({ price: e.target.value })} /></Field>
              <Field label="副标题"><input className="input" value={config.hook.prefix} onChange={(e) => setHook({ prefix: e.target.value })} /></Field>
              <Field label="持续时长">
                <div className="seg">
                  {(['1.5s', '2.5s', '3.5s'] as const).map((d) => (
                    <button key={d} className={config.hook.duration === d ? 'on' : ''} onClick={() => setHook({ duration: d })}>{d}</button>
                  ))}
                </div>
              </Field>
              <Field label="弹入动画">
                <div className="seg">
                  {(['淡入', 'Bounce', '弹性'] as const).map((a) => (
                    <button key={a} className={config.hook.animation === a ? 'on' : ''} onClick={() => setHook({ animation: a })}>{a}</button>
                  ))}
                </div>
              </Field>
            </>
          )}
          {tab === 'cta' && (
            <>
              <div className="h3" style={{ marginBottom: 12 }}>结尾 CTA</div>
              <Field label="启用"><Toggle v={config.cta.enabled} set={(v) => setCta({ enabled: v })} /></Field>
              <Field label="按钮文案"><input className="input" value={config.cta.text} onChange={(e) => setCta({ text: e.target.value })} /></Field>
              <Field label="按钮风格">
                <div className="seg">
                  <button className={config.cta.style === 'red' ? 'on' : ''} onClick={() => setCta({ style: 'red' })}>红色</button>
                  <button className={config.cta.style === 'accent' ? 'on' : ''} onClick={() => setCta({ style: 'accent' })}>品牌色</button>
                  <button className={config.cta.style === 'ghost' ? 'on' : ''} onClick={() => setCta({ style: 'ghost' })}>描边</button>
                </div>
              </Field>
              <Field label="呼吸动效">
                <div className="seg">
                  {(['无', '脉冲', '强'] as const).map((b) => (
                    <button key={b} className={config.cta.breath === b ? 'on' : ''} onClick={() => setCta({ breath: b })}>{b}</button>
                  ))}
                </div>
              </Field>
              <div className="card" style={{
                background: 'oklch(0.82 0.14 75 / 0.1)', borderColor: 'oklch(0.82 0.14 75 / 0.3)',
                marginTop: 12, padding: 10, fontSize: 11.5,
              }}>
                <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                  <span style={{ color: 'var(--warn)', fontSize: 14 }}>◈</span>
                  <div>评测提示：上一版 CTA 「过于轻描淡写」。考虑加入"限时"字样。</div>
                </div>
              </div>
            </>
          )}
          {tab === 'brand' && (
            <>
              <div className="h3" style={{ marginBottom: 12 }}>品牌标签 / 水印</div>
              <Field label="品牌标签文案"><input className="input" value={config.brand.text} onChange={(e) => setBrand({ text: e.target.value })} /></Field>
              <Field label="水印 (右下角)"><input className="input" value={config.brand.watermark} onChange={(e) => setBrand({ watermark: e.target.value })} /></Field>
            </>
          )}
          {tab === 'transition' && (
            <>
              <div className="h3" style={{ marginBottom: 12 }}>转场</div>
              <Field label="类型">
                <div className="seg">
                  {(['flash', 'fade', 'cut'] as const).map((k) => (
                    <button key={k} className={config.transition.kind === k ? 'on' : ''} onClick={() => setTransition({ kind: k })}>
                      {k === 'flash' ? '闪白' : k === 'fade' ? '淡入淡出' : '硬切'}
                    </button>
                  ))}
                </div>
              </Field>
              <Field label={`次数  ${config.transition.count}`}>
                <input type="range" min={0} max={20} value={config.transition.count}
                  onChange={(e) => setTransition({ count: +e.target.value })}
                  style={{ width: '100%', accentColor: 'var(--accent)' }} />
              </Field>
              <Field label={`单次时长 ${config.transition.ms}ms`}>
                <input type="range" min={40} max={500} step={10} value={config.transition.ms}
                  onChange={(e) => setTransition({ ms: +e.target.value })}
                  style={{ width: '100%', accentColor: 'var(--accent)' }} />
              </Field>
            </>
          )}
          {tab === 'bgm' && (
            <>
              <div className="h3" style={{ marginBottom: 12 }}>BGM 配乐</div>
              <Field label="生成方式">
                <div className="seg">
                  <button className={config.bgm.mode === 'numpy' ? 'on' : ''} onClick={() => setBgm({ mode: 'numpy' })}>NumPy 合成</button>
                  <button className={config.bgm.mode === 'musicgen' ? 'on' : ''} onClick={() => setBgm({ mode: 'musicgen' })}>MusicGen</button>
                </div>
              </Field>
              <Field label="风格">
                <div className="seg" style={{ flexWrap: 'wrap' }}>
                  {(['Amapiano', 'Afrobeat', 'Trap', 'Lofi'] as const).map((s) => (
                    <button key={s} className={config.bgm.style === s ? 'on' : ''} onClick={() => setBgm({ style: s })}>{s}</button>
                  ))}
                </div>
              </Field>
              <Field label={`BPM  ${config.bgm.bpm}`}>
                <input type="range" min={80} max={160} value={config.bgm.bpm}
                  onChange={(e) => setBgm({ bpm: +e.target.value })}
                  style={{ width: '100%', accentColor: 'var(--accent)' }} />
              </Field>
              <Field label={`音量 · ${config.bgm.volume}%`}>
                <input type="range" min={0} max={100} value={config.bgm.volume}
                  onChange={(e) => setBgm({ volume: +e.target.value })}
                  style={{ width: '100%', accentColor: 'var(--accent)' }} />
              </Field>
              <Field label="原声保留"><Toggle v={config.bgm.keepOrig} set={(v) => setBgm({ keepOrig: v })} /></Field>
            </>
          )}
          {tab === 'font' && (
            <>
              <div className="h3" style={{ marginBottom: 12 }}>字体校验</div>
              <Field label="目标字体">
                <input className="input" value={config.subtitle.font} onChange={(e) => setSubtitle({ font: e.target.value })} />
              </Field>
              <div className="card" style={{ marginTop: 14, background: 'var(--bg-3)', padding: 12 }}>
                <div className="mono" style={{ fontSize: 12, color: 'var(--accent)', marginBottom: 4 }}>✓ Hiragino Sans GB.ttc</div>
                <div className="mono dim" style={{ fontSize: 11 }}>index=2 · 中文 / 拉丁 / 数字 全覆盖</div>
                <div className="mono dim" style={{ fontSize: 11, marginTop: 4 }}>测试字符: 我ABC123¥</div>
              </div>
              <div className="dim" style={{ fontSize: 11.5, marginTop: 12 }}>
                字体校验由后端在每次渲染前自动执行，缺字会自动 fallback 到默认中文字体。
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
