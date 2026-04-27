// UI-only config (not data) — color tokens for role chips shared across screens.
import type { Role, RoleStyle } from '../api/types';

export const roleStyle: Record<Role, RoleStyle> = {
  hook:       { color: 'oklch(0.82 0.16 135)', label: 'Hook',     bg: 'oklch(0.82 0.16 135 / 0.1)' },
  pain_point: { color: 'oklch(0.78 0.14 25)',  label: '痛点',      bg: 'oklch(0.78 0.14 25 / 0.1)' },
  spec:       { color: 'oklch(0.78 0.14 210)', label: '参数',      bg: 'oklch(0.78 0.14 210 / 0.1)' },
  demo:       { color: 'oklch(0.82 0.14 75)',  label: '演示',      bg: 'oklch(0.82 0.14 75 / 0.1)' },
  social:     { color: 'oklch(0.72 0.14 310)', label: '社会证明',   bg: 'oklch(0.72 0.14 310 / 0.1)' },
  price:      { color: 'oklch(0.8 0.14 50)',   label: '价格',      bg: 'oklch(0.8 0.14 50 / 0.1)' },
  cta:        { color: 'oklch(0.78 0.14 160)', label: 'CTA',      bg: 'oklch(0.78 0.14 160 / 0.1)' },
};
