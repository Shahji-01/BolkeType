import { build } from 'esbuild';
await build({
  entryPoints: { main: 'apps/desktop/electron/main.ts', preload: 'apps/desktop/electron/preload.ts' },
  outdir: 'dist-electron',
  outExtension: { '.js': '.cjs' },
  bundle: true,
  platform: 'node',
  target: 'node22',
  external: ['electron'],
  sourcemap: true,
});
