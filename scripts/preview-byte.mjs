import { chromium } from '@playwright/test';
import path from 'node:path';
const browser = await chromium.launch({ channel: 'chrome' });
try {
  const page = await browser.newPage({ viewport: { width: 900, height: 600 }, reducedMotion: 'reduce' });
  await page.clock.install();
  await page.addInitScript(() => {
    window.gupshup = {
      subscribe: (fn) => {
        window.dispatchMood = fn;
        return () => {};
      },
      request: async () => true,
    };
  });
  await page.route('http://localhost/**', (route) => {
    const file = path.resolve('dist', '.' + new URL(route.request().url()).pathname);
    return file.startsWith(path.resolve('dist') + path.sep) ? route.fulfill({ path: file }) : route.abort();
  });
  await page.goto('http://localhost/index.html#byte');
  await page.locator('.byte-control').waitFor();
  await page.addStyleTag({
    content: `
  html.byte-window body {background:radial-gradient(ellipse at top,#343840,#17191c);display:grid;grid-template-columns:repeat(3,1fr);color:#ddd}
  #root{position:fixed;left:-2000px}
  figure{margin:auto;text-align:center;font:500 16px Inter, sans-serif;letter-spacing:.03em}
  figure .byte-art{width:220px;margin-bottom:8px}
  `,
  });
  for (const [state, mood] of [
    ['IDLE', 'idle'],
    ['RECORDING', 'listening'],
    ['TRANSCRIBING', 'thinking'],
    ['COMPLETED', 'done'],
    ['FAILED', 'retry'],
    ['IDLE', 'sleeping'],
  ]) {
    await page.evaluate((state) => {
      window.dispatchMood({ type: 'byte.state', state });
      window.dispatchMood({ type: 'level', level: 0.7 });
    }, state);
    if (mood === 'sleeping') await page.clock.fastForward(46000);
    await page.locator('#root .byte-art.' + mood).evaluate((el, mood) => {
      const fig = document.createElement('figure');
      fig.append(el.cloneNode(true), mood[0].toUpperCase() + mood.slice(1));
      document.body.append(fig);
    }, mood);
  }
  await page.screenshot({ path: 'docs/previews/byte.png' });
} finally {
  await browser.close();
}
