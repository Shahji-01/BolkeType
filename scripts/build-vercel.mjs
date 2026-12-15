import { execFileSync } from 'node:child_process';

process.env.SITE_URL ||= 'https://bolketype.shahji.dev/';
process.env.BOLKE_VERCEL_BUILD = '1';
execFileSync(process.platform === 'win32' ? 'python' : 'python3', ['scripts/package-vscode.py', '--vercel'], {
  stdio: 'inherit',
});
await import('./build-site.mjs');
