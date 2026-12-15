import { chromium, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import { stat, readFile } from 'node:fs/promises';
import { testLibrary } from './test-library.mjs';
const b = await chromium.launch({ channel: 'chrome' });
try {
  const page = await b.newPage({ reducedMotion: 'reduce' });
  const errors = [],
    requests = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('request', (r) => requests.push(r.url()));
  await page.addInitScript(() => {
    window.SpeechRecognition = class {
      start() {
        window.demoSpeech = this;
        this.onstart();
      }
      stop() {
        this.onend();
      }
      abort() {
        window.wasAborted = true;
      }
    };
  });
  const root = pathToFileURL('release/pages/index.html').href;
  await page.goto(root);
  await expect(page.locator('.sitebar .wordmark')).toHaveText('BolKe Type');
  await expect(page.locator('.hero a[download]')).toHaveAttribute('href', /BolKe-Type-Setup-[\d.]+\.exe$/);
  await expect(page.locator('#auto-chat')).toHaveText('Play banter');
  expect(requests.some((url) => url.endsWith('.mp4'))).toBe(false);
  expect(
    JSON.parse(await page.locator('script[type="application/ld+json"]').textContent()).offers.price,
  ).toBe('0');
  const canonical = await page.locator('link[rel=canonical]').getAttribute('href');
  expect(await readFile('release/pages/sitemap.xml', 'utf8')).toContain(canonical + 'privacy.html');
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    'content',
    canonical + 'social.jpg',
  );
  await expect(page.locator('.hero a[download]')).toHaveAttribute(
    'href',
    /^https:\/\/github.com\/Shahji-01\/BolkeType\/releases\/download\/v/,
  );
  for (const file of JSON.parse(await readFile('release/website/publish.json', 'utf8'))) {
    expect((await stat('release/pages/' + file)).size).toBeGreaterThan(0);
    expect(file.endsWith('.exe')).toBe(false);
  }
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 860 });
    await page.locator('#studio-tour').scrollIntoViewIfNeeded();
    await expect(page.locator('.tour-play')).toHaveAttribute('aria-label', 'Play tour');
    if (width !== 320)
      await page.locator('#studio-tour').screenshot({ path: '.local/tour-' + width + '.png' });
    for (let i = 0; i < 6; i++) {
      await page.locator('.tour-nav button').nth(i).click();
      await expect(page.locator('.tiles article').nth(i)).toBeVisible();
      await expect(page.locator('.tiles article:visible')).toHaveCount(1);
    }
    await page.locator('#why').scrollIntoViewIfNeeded();
    await expect(page.locator('#why-title')).toHaveText('Why BolKe Type?');
    if (width !== 320) await page.locator('#why').screenshot({ path: '.local/why-' + width + '.png' });
    await expect(page.locator('.before-after strong')).toContainText('₹2,50,000 next Monday');
    for (const [i, phrase] of [
      [1, 'useEffect'],
      [2, 'Hey Priya, can'],
      [0, '₹2,50,000'],
    ]) {
      await page.locator('.case-nav button').nth(i).click();
      await expect(page.locator('.before-after strong')).toContainText(phrase);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    for (const [i, id, provider] of [
      [1, 'cloud-speech', 'Deepgram'],
      [2, 'rewrite-models', 'DeepSeek'],
      [0, 'models', 'Whisper Small'],
    ]) {
      await page.locator('.engine-options button').nth(i).click();
      await expect(page.locator('.model-guide:visible')).toHaveCount(1);
      await expect(page.locator('#' + id)).toContainText(provider);
      await expect(page.locator('#' + id)).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    }
    if (width !== 320)
      await page.locator('#model-picker').screenshot({ path: '.local/models-' + width + '.png' });
    await expect(page.locator('#weekly-total')).toHaveText('15 min');
    await page.locator('#edit-count').fill('0');
    await expect(page.locator('#weekly-total')).toHaveText('0 min');
    await page.locator('#edit-count').fill('1');
    await expect(page.locator('#weekly-total')).toHaveText('1 min 15 sec');
    for (const [i, name] of ['Tiny', 'Base', 'Small', 'Medium'].entries()) {
      await page.locator('.priorities button').nth(i).click();
      await expect(page.locator('.pick-result strong')).toHaveText('Whisper ' + name);
    }
    await page.locator('#try-voice').click();
    expect(await page.evaluate(() => !!window.demoSpeech)).toBe(false);
    if (width !== 320)
      await page.locator('#playground').screenshot({ path: '.local/playground-' + width + '.png' });
    await page.locator('#record-demo').click();
    await page.evaluate(() => window.demoSpeech.onresult({ results: [[{ transcript: 'Hey, um, Priya' }]] }));
    await expect(page.locator('#cleaned')).toHaveText('Hey, Priya');
    await page.locator('#record-demo').click();
    await expect(page.locator('#copy-demo')).toBeEnabled();
    await page.locator('#record-demo').click();
    await page.evaluate(() => window.demoSpeech.onerror({ error: 'not-allowed' }));
    await expect(page.locator('#mic-state')).toContainText('Allow microphone');
    await page.locator('#record-demo').click();
    await page.keyboard.press('Escape');
    await expect(page.locator('#spoken')).toHaveValue('');
    expect(await page.evaluate(() => window.wasAborted)).toBe(true);
    await page.evaluate(() => {
      window.demoSpeech = undefined;
      window.wasAborted = false;
    });
    await page.locator('.film-button').click();
    await expect.poll(() => page.locator('video').evaluate((v) => v.duration)).toBe(72);
    expect(await page.locator('video').evaluate((v) => v.textTracks[0].cues?.length)).toBeGreaterThan(10);
    await page.keyboard.press('Escape');
    for (const path of ['terms', 'privacy', 'refunds']) {
      await page.goto(new URL(path + '.html', root).href);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      if (width === 390) await page.screenshot({ path: '.local/' + path + '-390.png' });
    }
    await page.goto(root);
  }
  expect(errors).toEqual([]);
  await testLibrary(b, canonical);
  console.log('Staged assets, metadata, caption playback, simulated speech and policy pages passed.');
} finally {
  await b.close();
}
