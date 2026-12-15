import { build } from 'esbuild';
import { publicSupport } from './public-support.mjs';
await build({
  define: { SITE_SUPPORT: JSON.stringify(publicSupport(process.env, true)) },
  entryPoints: { main: 'apps/desktop/electron/main.ts', preload: 'apps/desktop/electron/preload.ts' },
  outdir: 'dist-electron',
  outExtension: { '.js': '.cjs' },
  bundle: true,
  platform: 'node',
  target: 'node22',
  external: ['electron'],
  sourcemap: true,
});
