// Thin fetch wrapper. Returns empty defaults (not fixtures) when the backend is unreachable.
import type {
  Project, ProjectCard, ASRSentence, VisionFrame, Structure,
  Clip, EvalReport, Version, PipelineStep, QueueRow, PackagingConfig,
} from './types';

const BASE = (import.meta as any).env?.VITE_LUMO_API ?? 'http://127.0.0.1:8731';

async function jget<T>(path: string, fallback: T): Promise<T> {
  try {
    const res = await fetch(`${BASE}${path}`, { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as T;
  } catch {
    return fallback;
  }
}

async function jpost<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as T;
}

async function jdelete<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`, { method: 'DELETE' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as T;
}

async function jpostMultipart<T>(path: string, form: FormData): Promise<T> {
  const res = await fetch(`${BASE}${path}`, { method: 'POST', body: form });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as T;
}

const DEFAULT_PACKAGING: PackagingConfig = {
  subtitle: { font: 'Hiragino W6', size: 32, bg: 'dark', accent: true },
  hook: { enabled: false, price: '', prefix: '', duration: '2.5s', animation: 'Bounce' },
  cta: { enabled: false, style: 'red', text: '', breath: '脉冲' },
  brand: { text: '', watermark: '' },
  transition: { kind: 'flash', count: 6, ms: 120 },
  bgm: { mode: 'numpy', style: 'Amapiano', bpm: 110, volume: 35, keepOrig: true },
};

export interface LumoConfig {
  vision_enabled: boolean;
  select_provider: 'local' | 'cloud';
  dashscope_api_key: string;
}

export interface ModelEntry {
  id: string; label: string; provider: string; ready: boolean; note: string;
}
export interface ModelsResponse {
  asr: ModelEntry[];
  vision: ModelEntry[];
  structure: ModelEntry[];
  eval: ModelEntry[];
  tools: { ffmpeg: boolean; ollama: boolean; ollama_models: string[] };
}

const EMPTY_PROJECT: Project = {
  id: '', title: '', source: '', url: '', duration: 0, fps: 0, sizeMB: 0,
  captured: '', model: { asr: '', vision: '', omni: '' }, energy: 'medium',
  thumbs: [], productPicked: '',
};

const EMPTY_STRUCTURE: Structure = {
  story: '', products: [], segments: [], recommendation: '',
};

const EMPTY_EVAL: EvalReport = {
  round: 0, overall: 0, scores: {}, strengths: [], weaknesses: [], actions: [],
  verdict: '', oneLine: '',
};

export const api = {
  health: () => jget<{ ok: boolean; version: string }>('/health', { ok: false, version: 'offline' }),
  models: () => jget<ModelsResponse>('/models', {
    asr: [], vision: [], structure: [], eval: [],
    tools: { ffmpeg: false, ollama: false, ollama_models: [] },
  }),

  listProjects: () => jget<ProjectCard[]>('/projects', []),
  getProject: (id: string) => jget<Project>(`/projects/${id}`, EMPTY_PROJECT),

  getAsr: (id: string) => jget<ASRSentence[]>(`/projects/${id}/asr`, []),
  getVision: (id: string) => jget<VisionFrame[]>(`/projects/${id}/vision`, []),
  getStructure: (id: string) => jget<Structure>(`/projects/${id}/structure`, EMPTY_STRUCTURE),
  getClips: (id: string) => jget<Clip[]>(`/projects/${id}/clips`, []),
  getVersions: (id: string) => jget<Version[]>(`/projects/${id}/versions`, []),
  getEval: (id: string) => jget<EvalReport>(`/projects/${id}/eval`, EMPTY_EVAL),
  getPipeline: (id: string) => jget<PipelineStep[]>(`/projects/${id}/pipeline`, []),
  getQueue: () => jget<QueueRow[]>('/queue', []),

  startCapture: (body: { url: string; duration_sec: number }) =>
    jpost<{ task_id: string; project_id: string }>('/tasks/capture', body),
  startAnalysis: (project_id: string) =>
    jpost<{ task_id: string }>('/tasks/analyze', { project_id }),
  startRender: (project_id: string, clips: Clip[]) =>
    jpost<{ task_id: string }>('/tasks/render', { project_id, clips }),
  startHarness: (project_id: string) =>
    jpost<{ task_id: string }>('/tasks/harness', { project_id }),
  startAutoSelect: (project_id: string) =>
    jpost<{ task_id: string }>('/tasks/auto-select', { project_id }),
  applyActions: (project_id: string, action_ids: number[]) =>
    jpost<{ task_id: string }>('/tasks/apply', { project_id, action_ids }),

  saveClips: (project_id: string, clips: Clip[]) =>
    jpost<{ ok: true; count: number }>(`/projects/${project_id}/clips`, { clips }),

  getPackaging: (project_id: string) =>
    jget<PackagingConfig>(`/projects/${project_id}/packaging`, DEFAULT_PACKAGING),
  savePackaging: (project_id: string, config: PackagingConfig) =>
    jpost<{ ok: true }>(`/projects/${project_id}/packaging`, config),

  uploadVideo: (project_id: string, file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    return jpostMultipart<{ ok: true; size_mb: number; path: string }>(`/projects/${project_id}/upload`, fd);
  },

  deleteVersion: (project_id: string, v: string) =>
    jdelete<{ ok: true; removed: string[] }>(`/projects/${project_id}/versions/${v}`),

  getSrtUrl: (project_id: string, v: string) =>
    `${BASE}/projects/${project_id}/versions/${v}/srt`,

  cancelTask: (task_id: string) =>
    jpost<{ ok: true }>(`/tasks/${task_id}/cancel`, {}),

  getConfig: () => jget<LumoConfig>('/config', { vision_enabled: false, select_provider: 'local', dashscope_api_key: '' }),
  saveConfig: (cfg: LumoConfig) => jpost<LumoConfig>('/config', cfg),
};

export const LUMO_API_BASE = BASE;
