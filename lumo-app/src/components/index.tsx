import type { ReactNode } from 'react';

export function Chip({
  kind = 'neutral',
  children,
}: {
  kind?: 'ok' | 'warn' | 'run' | 'neutral';
  children: ReactNode;
}) {
  return (
    <span className={`chip ${kind}`}>
      <span className="dot" />
      {children}
    </span>
  );
}

export function PageHeader({
  eyebrow,
  title,
  meta,
  actions,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  meta?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 20, marginBottom: 22 }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        {eyebrow && <div className="eyebrow" style={{ marginBottom: 6 }}>{eyebrow}</div>}
        <div className="h1" style={{ marginBottom: 4 }}>{title}</div>
        {meta && <div className="muted" style={{ fontSize: 12.5 }}>{meta}</div>}
      </div>
      {actions && <div style={{ display: 'flex', gap: 8 }}>{actions}</div>}
    </div>
  );
}

export function Stat({ v, u, l, accent }: { v: ReactNode; u: string; l: string; accent?: boolean }) {
  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 3 }}>
        <span className="num" style={{ fontSize: 16, fontWeight: 600, color: accent ? 'var(--accent)' : 'var(--ink)' }}>{v}</span>
        <span className="dim mono" style={{ fontSize: 10 }}>{u}</span>
      </div>
      <div className="dim" style={{ fontSize: 10 }}>{l}</div>
    </div>
  );
}

export function Field({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div style={{ marginBottom: 14 }}>
      <div className="eyebrow" style={{ marginBottom: 6 }}>{label}</div>
      {children}
    </div>
  );
}

export function Toggle({ v, set }: { v: boolean; set: (x: boolean) => void }) {
  return (
    <button
      onClick={() => set(!v)}
      style={{ appearance: 'none', border: 0, background: 'transparent', padding: 0, cursor: 'pointer' }}
    >
      <div
        style={{
          width: 34, height: 20, borderRadius: 10,
          background: v ? 'var(--accent)' : 'var(--bg-3)',
          border: '1px solid var(--line-strong)',
          position: 'relative',
          transition: 'background 0.15s',
        }}
      >
        <div
          style={{
            position: 'absolute', top: 1.5, left: v ? 15 : 1.5,
            width: 15, height: 15, borderRadius: '50%', background: '#fff',
            boxShadow: '0 1px 3px rgba(0,0,0,0.2)', transition: 'left 0.15s',
          }}
        />
      </div>
    </button>
  );
}

export function TrackRow({
  label,
  sub,
  color,
  children,
}: {
  label: string;
  sub?: string;
  color: string;
  children: ReactNode;
}) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 6 }}>
      <div style={{ width: 112, flexShrink: 0, textAlign: 'right' }}>
        <div style={{ fontSize: 12, fontWeight: 500, whiteSpace: 'nowrap' }}>{label}</div>
        {sub && <div className="mono dim" style={{ fontSize: 10, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{sub}</div>}
      </div>
      <div
        style={{
          flex: 1, height: 40, background: 'var(--bg-3)',
          border: '1px solid var(--line)', borderRadius: 4,
          position: 'relative', overflow: 'hidden',
        }}
      >
        <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 2, background: color, opacity: 0.6 }} />
        {children}
      </div>
    </div>
  );
}

export function TimelineTrack({
  label,
  sub,
  height = 40,
  children,
}: {
  label: string;
  sub?: string;
  height?: number;
  children: ReactNode;
}) {
  return (
    <div style={{ display: 'flex', gap: 10, marginBottom: 6, alignItems: 'center' }}>
      <div style={{ width: 76, textAlign: 'right', flexShrink: 0 }}>
        <div style={{ fontSize: 11.5, fontWeight: 500 }}>{label}</div>
        {sub && <div className="mono dim" style={{ fontSize: 9.5 }}>{sub}</div>}
      </div>
      <div
        style={{
          flex: 1, height, background: 'var(--bg-3)',
          border: '1px solid var(--line)', borderRadius: 4,
          position: 'relative', overflow: 'hidden',
        }}
      >
        {children}
      </div>
    </div>
  );
}
