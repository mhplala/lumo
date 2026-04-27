import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Vite config for Tauri: fixed port, no host restriction, HMR over ws.
export default defineConfig({
  plugins: [react()],
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    host: '127.0.0.1',
    hmr: { protocol: 'ws', host: '127.0.0.1', port: 1421 },
  },
  envPrefix: ['VITE_', 'TAURI_ENV_*'],
  build: {
    target: 'safari15',
    minify: 'esbuild',
    sourcemap: false,
  },
});
