// Resolve an asset URL to an absolute one when it comes from the backend (e.g. /frames/foo.jpg).
import { LUMO_API_BASE } from '../api/client';

export function asset(path: string | undefined | null): string {
  if (!path) return '';
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  if (path.startsWith('/frames/')) return `${LUMO_API_BASE}${path}`;
  return path; // /assets/* are bundled by Vite
}
