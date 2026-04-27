import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { AccentKey, Density, Project, Route, ThemeMode } from '../api/types';
import { api } from '../api/client';

interface AppCtxValue {
  route: Route;
  setRoute: (r: Route) => void;
  project: Project;
  setProject: (p: Project) => void;
  theme: ThemeMode;
  setTheme: (t: ThemeMode) => void;
  accent: AccentKey;
  setAccent: (a: AccentKey) => void;
  density: Density;
  setDensity: (d: Density) => void;
  showVision: boolean;
  setShowVision: (v: boolean) => void;
  tweaksOpen: boolean;
  setTweaksOpen: (v: boolean) => void;
}

const EMPTY_PROJECT: Project = {
  id: 'main', title: 'Lumo', source: 'local', url: '', duration: 0, fps: 0, sizeMB: 0,
  captured: '', model: { asr: '', vision: '', omni: '' }, energy: 'medium',
  thumbs: [], productPicked: '',
};

const AppCtx = createContext<AppCtxValue | null>(null);
export const useApp = (): AppCtxValue => {
  const v = useContext(AppCtx);
  if (!v) throw new Error('useApp must be inside <AppProvider>');
  return v;
};

const ACCENTS: Record<AccentKey, { base: string; ink: string; lightBase: string; lightInk: string }> = {
  lumo: { base: 'oklch(0.82 0.16 135)', ink: 'oklch(0.35 0.12 135)', lightBase: 'oklch(0.62 0.17 140)', lightInk: 'oklch(0.3 0.15 140)' },
  cyan: { base: 'oklch(0.78 0.14 210)', ink: 'oklch(0.35 0.12 210)', lightBase: 'oklch(0.6 0.16 220)', lightInk: 'oklch(0.28 0.14 220)' },
  mauve: { base: 'oklch(0.72 0.14 310)', ink: 'oklch(0.3 0.13 310)', lightBase: 'oklch(0.58 0.2 320)', lightInk: 'oklch(0.26 0.16 320)' },
  amber: { base: 'oklch(0.82 0.14 75)', ink: 'oklch(0.35 0.12 75)', lightBase: 'oklch(0.68 0.16 60)', lightInk: 'oklch(0.3 0.14 60)' },
};

function applyAccent(key: AccentKey, theme: ThemeMode) {
  const a = ACCENTS[key] ?? ACCENTS.lumo;
  const root = document.documentElement;
  root.style.setProperty('--accent', theme === 'light' ? a.lightBase : a.base);
  root.style.setProperty('--accent-ink', theme === 'light' ? a.lightInk : a.ink);
}

const LS = {
  get: <T,>(k: string, f: T): T => {
    try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : f; } catch { return f; }
  },
  set: (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* */ } },
};

export function AppProvider({ children }: { children: ReactNode }) {
  const [route, setRouteRaw] = useState<Route>(() => LS.get<Route>('lumo:route', 'projects'));
  const [project, setProject] = useState<Project>(EMPTY_PROJECT);
  const [theme, setTheme] = useState<ThemeMode>(() => LS.get<ThemeMode>('lumo:theme', 'dark'));
  const [accent, setAccent] = useState<AccentKey>(() => LS.get<AccentKey>('lumo:accent', 'lumo'));
  const [density, setDensity] = useState<Density>(() => LS.get<Density>('lumo:density', 'cozy'));
  const [showVision, setShowVision] = useState<boolean>(() => LS.get<boolean>('lumo:showVision', true));
  const [tweaksOpen, setTweaksOpen] = useState(false);

  const setRoute = (r: Route) => { setRouteRaw(r); LS.set('lumo:route', r); };

  useEffect(() => {
    api.getProject('main').then((p) => { if (p.id) setProject(p); });
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    applyAccent(accent, theme);
    LS.set('lumo:theme', theme); LS.set('lumo:accent', accent);
    LS.set('lumo:density', density); LS.set('lumo:showVision', showVision);
  }, [theme, accent, density, showVision]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag && /INPUT|TEXTAREA/.test(tag)) return;
      if (e.key === 't' || e.key === 'T') setTheme((th) => (th === 'dark' ? 'light' : 'dark'));
      if ((e.metaKey || e.ctrlKey) && (e.key === ',' || e.key === '，')) {
        e.preventDefault(); setTweaksOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const value: AppCtxValue = {
    route, setRoute, project, setProject,
    theme, setTheme, accent, setAccent, density, setDensity,
    showVision, setShowVision, tweaksOpen, setTweaksOpen,
  };
  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}
