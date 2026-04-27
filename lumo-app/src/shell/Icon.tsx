import type { ReactNode } from 'react';

export type IconName =
  | 'projects' | 'plus' | 'queue' | 'globe' | 'waves' | 'struct' | 'text'
  | 'timeline' | 'package' | 'export' | 'chart' | 'gear' | 'play' | 'pause'
  | 'back' | 'sparkle' | 'search' | 'camera' | 'link' | 'check' | 'close'
  | 'arrow' | 'filter' | 'menu' | 'clock' | 'bolt' | 'trash' | 'eye' | 'download';

const PATHS: Record<IconName, ReactNode> = {
  projects: <><rect x="2" y="4" width="12" height="9" rx="1.5"/><path d="M2 7h12M5 4V2.5M11 4V2.5"/></>,
  plus: <path d="M8 3v10M3 8h10"/>,
  queue: <path d="M3 4h10M3 8h10M3 12h6"/>,
  globe: <><circle cx="8" cy="8" r="5.5"/><path d="M2.5 8h11M8 2.5c2 2 2 9 0 11M8 2.5c-2 2-2 9 0 11"/></>,
  waves: <path d="M2 5c1.3 0 1.3 2 2.7 2S6 5 7.3 5s1.3 2 2.7 2 1.3-2 2.6-2M2 11c1.3 0 1.3-2 2.7-2S6 11 7.3 11s1.3-2 2.7-2 1.3 2 2.6 2"/>,
  struct: <><rect x="2" y="2.5" width="12" height="4" rx="0.8"/><rect x="2" y="9.5" width="7" height="4" rx="0.8"/><rect x="11" y="9.5" width="3" height="4" rx="0.8"/></>,
  text: <path d="M3 3.5h10M6 3.5v9M3 8h7"/>,
  timeline: <path d="M2 5h4l1.5-2h1L10 5h4M2 11h4l1.5 2h1L10 11h4"/>,
  package: <path d="M2.5 5 8 2.5 13.5 5 8 7.5 2.5 5zM2.5 5v6L8 13.5M13.5 5v6L8 13.5"/>,
  export: <path d="M8 2v8M5 6l3-4 3 4M3 13h10"/>,
  chart: <path d="M2.5 13V3M2.5 13H13M5 10V7M8 10V4M11 10V8"/>,
  gear: <><circle cx="8" cy="8" r="2"/><path d="M8 1v2M8 13v2M1 8h2M13 8h2M3 3l1.5 1.5M11.5 11.5 13 13M3 13l1.5-1.5M11.5 4.5 13 3"/></>,
  play: <path d="M5 3v10l8-5z"/>,
  pause: <><rect x="4" y="3" width="3" height="10"/><rect x="9" y="3" width="3" height="10"/></>,
  back: <path d="M10 3 5 8l5 5"/>,
  sparkle: <path d="M8 2l1.5 4 4 1.5-4 1.5L8 13l-1.5-4-4-1.5 4-1.5L8 2z"/>,
  search: <><circle cx="7" cy="7" r="4"/><path d="M10 10l3 3"/></>,
  camera: <><rect x="2" y="4" width="12" height="9" rx="1.5"/><circle cx="8" cy="8.5" r="2.5"/></>,
  link: <path d="M7 9l2-2M6 4.5 7.5 3a2.5 2.5 0 0 1 3.5 3.5L9.5 8M10 11.5 8.5 13A2.5 2.5 0 0 1 5 9.5L6.5 8"/>,
  check: <path d="M3 8l3 3 7-7"/>,
  close: <path d="M3 3l10 10M13 3 3 13"/>,
  arrow: <path d="M3 8h10M10 5l3 3-3 3"/>,
  filter: <path d="M2 4h12l-4.5 5v4L6.5 11V9z"/>,
  menu: <><circle cx="8" cy="3" r="1"/><circle cx="8" cy="8" r="1"/><circle cx="8" cy="13" r="1"/></>,
  clock: <><circle cx="8" cy="8" r="5.5"/><path d="M8 5v3l2 1.5"/></>,
  bolt: <path d="M9 2 3 9h4l-1 5 6-7H8z"/>,
  trash: <path d="M3 4.5h10M5.5 4.5V3a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v1.5M5 4.5l.7 8a1 1 0 0 0 1 .9h2.6a1 1 0 0 0 1-.9l.7-8"/>,
  eye: <><path d="M2 8s2-4 6-4 6 4 6 4-2 4-6 4-6-4-6-4z"/><circle cx="8" cy="8" r="1.5"/></>,
  download: <path d="M8 2v8M5 7l3 3 3-3M3 13h10"/>,
};

export function Icon({ name, size = 14 }: { name: IconName; size?: number }) {
  return (
    <svg
      width={size} height={size} viewBox="0 0 16 16"
      fill="none" stroke="currentColor" strokeWidth={1.3}
      strokeLinecap="round" strokeLinejoin="round"
    >
      {PATHS[name]}
    </svg>
  );
}
