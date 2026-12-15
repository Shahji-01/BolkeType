import { defineConfig } from 'vite';
import { publicSupport } from './scripts/public-support.mjs';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';
export default defineConfig({
  root: 'apps/desktop',
  base: './',
  define: { SITE_SUPPORT: JSON.stringify(publicSupport(process.env, true)) },
  plugins: [react(), tailwind()],
  build: { outDir: '../../dist', emptyOutDir: true },
  server: { host: '127.0.0.1', port: 5173, strictPort: true },
});
