import { chromium, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import { stat, readFile, mkdir } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { createHash } from 'node:crypto';
const browser = await chromium.launch({ channel: 'chrome' });
try {
  const issues = [];
  const page = await browser.newPage();
  page.on('requestfailed', (req) => issues.push(req.url()));
  page.on('request', (req) => {
    if (!req.url().startsWith('file:')) issues.push(req.url());
  });
  page.on('pageerror', (e) => issues.push(e.message));
  await mkdir('docs/previews', { recursive: true });
  for (const width of [1440, 1024, 768, 390, 320]) {
    const height = width > 800 ? 980 : 844;
    await page.setViewportSize({ width, height });
    await page.goto(pathToFileURL('release/website/index.html').href);
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all(
        Array.from(document.images, (img) => {
          img.loading = 'eager';
          return img.decode();
        }),
      );
    });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    expect(await page.evaluate(() => Array.from(document.fonts, (font) => font.status))).toEqual([
      'loaded',
      'loaded',
    ]);
    if (width === 1440 || width === 390) {
      await page.screenshot({ path: 'docs/previews/website-' + width + '.png' });
      await page.screenshot({ path: '.local/full-' + width + '.png', fullPage: true });
    }
    if (width <= 800) {
      await page.locator('.menu').click();
      await expect(page.locator('nav')).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.locator('nav')).toBeHidden();
    }
    await page.locator('#play').click();
    await expect(page.locator('.levels')).toHaveClass(/playing/);
    for (const [mode, part] of [
      ['smart', '\n\nNext'],
      ['clean', 'Hey Priya, can'],
      ['verbatim', 'Wait, wait'],
      ['developer', 'useEffect'],
    ]) {
      await page.locator('[data-mode=' + mode + ']').click();
      expect(await page.locator('#written').textContent()).toContain(part);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    }
    await page.locator('#faq summary').first().click();
    await expect(page.locator('#faq details').first()).toHaveAttribute('open', '');
    console.log(width + 'px passed');
  }
  const full = await browser.newPage({ viewport: { width: 1440, height: 950 }, deviceScaleFactor: 0.45 });
  await full.goto(pathToFileURL('release/website/index.html').href);
  await full.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(
      Array.from(document.images, (img) => {
        img.loading = 'eager';
        return img.decode();
      }),
    );
  });
  await full.screenshot({ path: 'docs/previews/website-full.png', fullPage: true });
  const links = await page.locator('a').evaluateAll((els) => els.map((el) => el.getAttribute('href')));
  for (const url of new Set(links)) {
    if (url.startsWith('#')) await expect(page.locator(url)).toHaveCount(1);
    else expect((await stat('release/website/' + url)).size).toBeGreaterThan(0);
  }
  const exe = links.find((url) => url.endsWith('.exe'));
  const hash = createHash('sha256');
  for await (const chunk of createReadStream('release/website/' + exe)) hash.update(chunk);
  expect(hash.digest('hex')).toBe((await readFile('release/0.7.0/' + exe + '.sha256', 'utf8')).split(' ')[0]);
  expect(issues).toEqual([]);
  console.log('Local navigation, installer checksum and assets passed.');
} finally {
  await browser.close();
}
