import { useEffect, useState } from 'react';
import { PageHeader, Chip } from '../components';
import { api, type ModelsResponse, type ModelEntry, type LumoConfig } from '../api/client';

export function SettingsScreen() {
  const [health, setHealth] = useState<{ ok: boolean; version: string }>({ ok: false, version: 'offline' });
  const [models, setModels] = useState<ModelsResponse | null>(null);
  const [cfg, setCfg] = useState<LumoConfig | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.health().then(setHealth);
    api.models().then(setModels);
    api.getConfig().then(setCfg);
  }, []);

  const updateConfig = async (patch: Partial<LumoConfig>) => {
    const base: LumoConfig = cfg ?? { vision_enabled: false, select_provider: 'local', dashscope_api_key: '' };
    const next: LumoConfig = { ...base, ...patch };
    setSaving(true);
    setCfg(next);
    try { await api.saveConfig(next); } finally { setSaving(false); }
  };

  const [keyDraft, setKeyDraft] = useState<string>('');
  const [keyShown, setKeyShown] = useState(false);
  useEffect(() => { if (cfg) setKeyDraft(cfg.dashscope_api_key || ''); }, [cfg?.dashscope_api_key]);
  const keyDirty = (cfg?.dashscope_api_key || '') !== keyDraft;

  const Section = ({ title, items }: { title: string; items: ModelEntry[] }) => (
    <div className="card" style={{ padding: 18, marginBottom: 14 }}>
      <div className="h3" style={{ marginBottom: 12 }}>{title}</div>
      {items.length === 0 ? (
        <div className="dim" style={{ fontSize: 12 }}>未加载（检查后端连接）</div>
      ) : items.map((m, i) => (
        <div key={m.id} style={{
          padding: '10px 0',
          borderTop: i === 0 ? 0 : '1px solid var(--line)',
          display: 'flex', alignItems: 'center', gap: 12,
        }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 2 }}>
              <span style={{ fontSize: 12.5, fontWeight: 500 }}>{m.label}</span>
              <span className="chip mono dim" style={{ fontSize: 10 }}>{m.provider}</span>
            </div>
            <div className="mono dim" style={{ fontSize: 10.5 }}>{m.note}</div>
          </div>
          <Chip kind={m.ready ? 'ok' : 'warn'}>{m.ready ? '就绪' : '未配置'}</Chip>
        </div>
      ))}
    </div>
  );

  return (
    <div className="page"><div className="page-inner" style={{ maxWidth: 920 }}>
      <PageHeader eyebrow="偏好设置" title="设置" />

      <div className="card" style={{ padding: 18, marginBottom: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Chip kind={health.ok ? 'ok' : 'warn'}>{health.ok ? '后端已连接' : '后端未连接'}</Chip>
          <div className="mono" style={{ fontSize: 12 }}>v{health.version}</div>
          <div style={{ flex: 1 }} />
          <div className="mono dim" style={{ fontSize: 10.5 }}>127.0.0.1:8731</div>
        </div>
        {models && (
          <div style={{ marginTop: 12, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Chip kind={models.tools.ffmpeg ? 'ok' : 'warn'}>ffmpeg {models.tools.ffmpeg ? '✓' : '✗'}</Chip>
            <Chip kind={models.tools.ollama ? 'ok' : 'warn'}>
              Ollama {models.tools.ollama ? `${models.tools.ollama_models.length} models` : '无模型'}
            </Chip>
          </div>
        )}
      </div>

      <div className="card" style={{ padding: 18, marginBottom: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ flex: 1 }}>
            <div className="h3" style={{ marginBottom: 4 }}>视觉分析</div>
            <div className="dim" style={{ fontSize: 12, lineHeight: 1.5 }}>
              关闭时管线是纯 ASR：抽帧 / 逐帧描述都不跑，transcript.jsonl 只含语音。
              打开时保留历史 frame_description 字段（需要自行接入多模态模型）。
            </div>
          </div>
          <div className="seg" style={{ flexShrink: 0 }}>
            <button className={!cfg?.vision_enabled ? 'on' : ''} disabled={saving}
              onClick={() => updateConfig({ vision_enabled: false })}>关闭</button>
            <button className={cfg?.vision_enabled ? 'on' : ''} disabled={saving}
              onClick={() => updateConfig({ vision_enabled: true })}>开启</button>
          </div>
        </div>
      </div>

      <div className="card" style={{ padding: 18, marginBottom: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ flex: 1 }}>
            <div className="h3" style={{ marginBottom: 4 }}>选句模型</div>
            <div className="dim" style={{ fontSize: 12, lineHeight: 1.5 }}>
              本地：Ollama（<span className="mono">qwen3.5:0.8b</span>，可用 <span className="mono">LUMO_SELECT_MODEL</span> 覆盖）。
              云端：DashScope OpenAI 兼容接口（<span className="mono">qwen-plus</span>）。
            </div>
          </div>
          <div className="seg" style={{ flexShrink: 0 }}>
            <button className={cfg?.select_provider === 'local' ? 'on' : ''} disabled={saving}
              onClick={() => updateConfig({ select_provider: 'local' })}>本地</button>
            <button className={cfg?.select_provider === 'cloud' ? 'on' : ''} disabled={saving}
              onClick={() => updateConfig({ select_provider: 'cloud' })}>云端</button>
          </div>
        </div>

        {cfg?.select_provider === 'cloud' && (
          <div style={{ marginTop: 14, paddingTop: 14, borderTop: '1px solid var(--line)' }}>
            <div className="eyebrow" style={{ marginBottom: 6, display: 'flex', alignItems: 'center', gap: 8 }}>
              DashScope API key
              <Chip kind={cfg?.dashscope_api_key ? 'ok' : 'warn'}>
                {cfg?.dashscope_api_key ? '已配置' : '未配置'}
              </Chip>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                className="input mono"
                type={keyShown ? 'text' : 'password'}
                placeholder="sk-..."
                value={keyDraft}
                onChange={(e) => setKeyDraft(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && keyDirty) updateConfig({ dashscope_api_key: keyDraft.trim() }); }}
                style={{ flex: 1, height: 32, fontSize: 12 }}
              />
              <button className="btn ghost tiny" onClick={() => setKeyShown((v) => !v)}>
                {keyShown ? '隐藏' : '显示'}
              </button>
              <button className="btn tiny" disabled={!keyDirty || saving}
                onClick={() => updateConfig({ dashscope_api_key: keyDraft.trim() })}>
                保存
              </button>
            </div>
            <div className="dim" style={{ fontSize: 11, marginTop: 6 }}>
              保存后立即生效，无需重启。也可改 <span className="mono">lumo-backend/.env</span> 里的 <span className="mono">DASHSCOPE_API_KEY</span>，UI 留空时会回退到 env。
            </div>
          </div>
        )}
      </div>

      {models && (
        <>
          <Section title="ASR · 语音转录" items={models.asr} />
          {cfg?.vision_enabled && <Section title="视觉描述" items={models.vision} />}
          <Section title="结构理解 / 选句" items={models.structure} />
          <Section title="评测" items={models.eval} />
        </>
      )}

      <div className="card" style={{ padding: 18 }}>
        <div className="h3" style={{ marginBottom: 8 }}>云端 API Key 配置</div>
        <div className="dim" style={{ fontSize: 12, lineHeight: 1.6 }}>
          Key 在 <span className="mono">lumo-backend/.env</span> 中配置（参考 <span className="mono">.env.example</span>）。
          修改后需重启 app 让 sidecar 重新读取环境变量。
        </div>
      </div>
    </div></div>
  );
}
