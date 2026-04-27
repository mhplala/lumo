import type { ReactNode } from 'react';
import { Icon, type IconName } from '../shell/Icon';

export function Empty({
  icon = 'sparkle',
  title,
  hint,
  action,
}: {
  icon?: IconName;
  title: string;
  hint?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div
      className="card"
      style={{
        padding: 40, textAlign: 'center', background: 'var(--bg-2)',
        borderStyle: 'dashed', borderColor: 'var(--line-strong)',
      }}
    >
      <div style={{ color: 'var(--ink-3)', display: 'inline-flex', marginBottom: 12 }}>
        <Icon name={icon} size={22} />
      </div>
      <div style={{ fontSize: 14, fontWeight: 500, marginBottom: 6 }}>{title}</div>
      {hint && <div className="dim" style={{ fontSize: 12, lineHeight: 1.6 }}>{hint}</div>}
      {action && <div style={{ marginTop: 14 }}>{action}</div>}
    </div>
  );
}
