import { useEffect, useRef, useState } from 'react';
import { LUMO_API_BASE } from './client';

export interface ProgressEvent {
  task_id: string;
  kind: string;
  phase: string;
  pct: number;
  log?: string;
  eta?: string;
  done?: boolean;
}

export function useWSProgress(taskId: string | null) {
  const [events, setEvents] = useState<ProgressEvent[]>([]);
  const [connected, setConnected] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    if (!taskId) return;
    const base = LUMO_API_BASE.replace(/^http/, 'ws');
    const ws = new WebSocket(`${base}/ws/progress?task=${encodeURIComponent(taskId)}`);
    wsRef.current = ws;
    ws.onopen = () => setConnected(true);
    ws.onclose = () => setConnected(false);
    ws.onmessage = (ev) => {
      try {
        const data = JSON.parse(ev.data) as ProgressEvent;
        setEvents((arr) => [...arr.slice(-200), data]);
      } catch { /* ignore */ }
    };
    return () => { ws.close(); };
  }, [taskId]);

  const latest = events[events.length - 1];
  return { events, latest, connected };
}
