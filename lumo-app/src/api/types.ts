// Shared TS types — mirrored by Pydantic models in lumo-backend/app/models.py

export type ProjectStatus = 'ready' | 'eval' | 'capture' | 'analyze' | 'draft';

export interface Project {
  id: string;
  title: string;
  source: string;
  url: string;
  duration: number;
  fps: number;
  sizeMB: number;
  captured: string;
  model: { asr: string; vision: string; omni: string };
  energy: 'low' | 'medium' | 'high';
  thumbs: string[];
  productPicked: string;
}

export interface ProjectCard {
  id: string;
  title: string;
  cover: string;
  status: ProjectStatus;
  progress?: number;
  score?: number;
  duration?: number;
  createdAt: string;
  versions: number;
  kind: '带货' | '娱乐' | '内容';
}

export type Role = 'hook' | 'pain_point' | 'spec' | 'demo' | 'social' | 'price' | 'cta';

export interface ASRSentence {
  t: number;
  d: number;
  text: string;
  sel: boolean;
  role: Role | null;
}

export interface VisionFrame {
  t: number;
  tag: string;
  desc: string;
}

export interface StructureSegment {
  from: number;
  to: number;
  type: 'intro' | 'product' | 'pricing' | 'interaction' | 'other';
  desc: string;
}

export interface StructureProduct {
  name: string;
  from: number;
  to: number;
  price: string;
  specs: string[];
  best: string;
  color: 'ok' | 'warn' | 'info';
  pick?: boolean;
}

export interface Structure {
  story: string;
  products: StructureProduct[];
  segments: StructureSegment[];
  recommendation: string;
}

export interface Clip {
  id: string;
  role: Role;
  start: number;
  end: number;
  hook: string;
  score: number;
  sentences: number[];
}

export interface EvalAction {
  kind: 'replace' | 'add_more' | 'reorder' | 'remove';
  target: string;
  reason: string;
  suggest: string;
}

export interface EvalReport {
  round: number;
  overall: number;
  scores: Record<string, number>;
  strengths: string[];
  weaknesses: string[];
  actions: EvalAction[];
  verdict: 'pass' | 'needs_work' | 'redo' | string;
  oneLine: string;
}

export interface Version {
  v: string;
  label: string;
  duration: number;
  score: number;
  notes: string;
  date: string;
  cover: string;
}

export interface CaptureLog {
  t: string;
  lv: 'ok' | 'info' | 'warn' | 'err';
  msg: string;
}

export interface PipelineStep {
  id: string;
  label: string;
  desc: string;
  status: 'done' | 'run' | 'queue';
  pct: number;
  time?: string;
}

export interface RoleStyle {
  color: string;
  label: string;
  bg: string;
}

export interface QueueRow {
  name: string;
  stage: string;
  pct: number;
  time: string;
  model: string;
  status: 'run' | 'done' | 'queue' | 'err';
}

export type ThemeMode = 'light' | 'dark';
export type AccentKey = 'lumo' | 'cyan' | 'mauve' | 'amber';
export type Density = 'cozy' | 'compact';

export type Route =
  | 'projects' | 'new' | 'queue'
  | 'capture' | 'analysis' | 'structure' | 'editor' | 'timeline' | 'package' | 'export' | 'eval'
  | 'settings';

export interface PackagingConfig {
  subtitle: { font: string; size: number; bg: 'dark' | 'light'; accent: boolean };
  hook: { enabled: boolean; price: string; prefix: string; duration: '1.5s' | '2.5s' | '3.5s'; animation: '淡入' | 'Bounce' | '弹性' };
  cta: { enabled: boolean; style: 'red' | 'accent' | 'ghost'; text: string; breath: '无' | '脉冲' | '强' };
  brand: { text: string; watermark: string };
  transition: { kind: 'flash' | 'fade' | 'cut'; count: number; ms: number };
  bgm: { mode: 'numpy' | 'musicgen'; style: 'Amapiano' | 'Afrobeat' | 'Trap' | 'Lofi'; bpm: number; volume: number; keepOrig: boolean };
}
