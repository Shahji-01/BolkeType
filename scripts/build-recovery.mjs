import { build } from 'esbuild';
await build({
  entryPoints: ['services/contributions/fallback.mjs'],
  outfile: '.local/bolketype-recovery.js',
  platform: 'browser',
  format: 'esm',
  target: 'es2022',
  bundle: true,
  legalComments: 'none',
});
console.log('Cloudflare dashboard module ready in .local/bolketype-recovery.js');
