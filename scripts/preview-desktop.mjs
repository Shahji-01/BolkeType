// Render the production desktop UI with illustrative data only. No user profile or microphone.
import { chromium } from '@playwright/test';
import { build } from 'esbuild';
const bundle = await build({
  entryPoints: ['packages/shared/contracts.ts'],
  bundle: true,
  platform: 'node',
  format: 'esm',
  write: false,
});
const { defaults } = await import(
  'data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64')
);
import path from 'node:path';
const browser = await chromium.launch({ channel: 'chrome' });
try {
  const page = await browser.newPage({ viewport: { width: 1180, height: 890 }, deviceScaleFactor: 1 });
  await page.addInitScript(
    (settings) => {
      const samples = [
        ['clean', 'Hey Priya, can we move the design review to Thursday afternoon?', 6],
        ['developer', 'Update the useEffect hook so it only runs when the user ID changes.', 8],
        ['verbatim', 'Pick up coffee and fresh bread on the way home.', 5],
      ];
      const history = samples.map(([mode, final, duration], i) => ({
        id: String(i),
        mode,
        final,
        original: final,
        duration,
        words: final.split(' ').length,
        created: new Date(new Date().setHours(12 - i, 24, 0)).toISOString(),
      }));
      const health = {
        ok: true,
        model: { available: ['small'], loaded: 'small', device: 'cuda', download: { state: 'idle' } },
      };
      const snapshot = { state: 'IDLE', text: '', error: '', warning: '', original: '' };
      window.gupshup = {
        subscribe: () => () => {},
        request: async (action) =>
          action === 'health'
            ? health
            : action === 'byte.get'
              ? { visible: false, size: 128 }
              : { settings, history, health, snapshot, vocabulary: [], usage: [], shortcutError: '' },
      };
    },
    { ...defaults, onboarded: true, theme: 'dark', mode: 'clean' },
  );
  page.on('pageerror', (e) => console.log(e.message));
  await page.route('http://localhost/**', (route) => {
    const name = new URL(route.request().url()).pathname;
    const resolved = path.resolve('dist', '.' + name);
    if (!resolved.startsWith(path.resolve('dist') + path.sep)) return route.abort();
    return route.fulfill({ path: resolved });
  });
  await page.goto('http://localhost/index.html');
  await page.getByRole('button', { name: 'Start dictating' }).waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: 'apps/website/desktop.png' });
  await page.locator('html').evaluate((root) => (root.dataset.theme = 'light'));
  await page.screenshot({ path: 'docs/home-light.png' });
} finally {
  await browser.close();
}
