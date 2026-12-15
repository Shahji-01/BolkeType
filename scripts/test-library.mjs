import { expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { libraryFiles } from './website-library.mjs';

export async function testLibrary(browser, canonical) {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const files = JSON.parse(await readFile('release/website/publish.json', 'utf8'));
  const sitemap = await readFile('release/pages/sitemap.xml', 'utf8');
  const { version } = JSON.parse(await readFile('package.json', 'utf8'));
  const installer = 'BolKe-Type-Setup-' + version + '.exe';
  const target = 'https://github.com/Shahji-01/GupShup-Liko/releases/download/v' + version + '/' + installer;
  await page.route('**/*', (route) => {
    const url = route.request().url();
    if (url === target)
      return route.fulfill({
        headers: { 'Content-Disposition': 'attachment; filename="' + installer + '"' },
        contentType: 'application/octet-stream',
        body: 'download test',
      });
    if (!url.startsWith(canonical)) {
      errors.push(url);
      return route.abort();
    }
    const file = url.slice(canonical.length) || 'index.html';
    if (file === 'broken/nested/page')
      return route.fulfill({ path: 'release/pages/404.html', status: 404, contentType: 'text/html' });
    if (!files.includes(file)) {
      errors.push(file);
      return route.abort();
    }
    return route.fulfill({ path: 'release/pages/' + file });
  });
  for (const name of libraryFiles) {
    const missing = name === '404.html';
    await page.goto(canonical + (missing ? 'broken/nested/page' : name));
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.locator('.get-app')).toHaveAttribute('href', target);
    await expect(page.locator('footer a[download]')).toHaveAttribute('href', target);
    await expect(page.locator('nav a[href="docs.html"]')).toHaveCount(0);
    await expect(page.locator('footer a[href="docs.html"]')).toHaveText('Documentation');
    await page.evaluate(() => document.fonts.ready);
    if (missing) {
      await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', 'noindex');
      expect(sitemap).not.toContain('404.html');
    } else {
      expect(sitemap).toContain(canonical + name);
      await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', canonical + name);
      expect(JSON.parse(await page.locator('script[type="application/ld+json"]').textContent()).url).toBe(
        canonical + name,
      );
    }
    for (const link of await page.locator('a').evaluateAll((a) => a.map((el) => el.href))) {
      if (missing && link === page.url() + '#content') continue;
      if (link.startsWith(canonical)) expect(files).toContain(link.slice(canonical.length).split('#')[0]);
      else expect(link).toMatch(/^https:\/\/(github.com|wisprflow.ai|support.microsoft.com)\//);
    }
    for (const width of [1440, 1024, 900, 768, 390, 320]) {
      await page.setViewportSize({ width, height: 850 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth), name + ' at ' + width).toBe(
        width,
      );
    }
    await page.locator('.menu').click();
    await expect(page.locator('#navigation a').first()).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.locator('.menu')).toBeFocused();
    await expect(page.locator('#navigation')).toBeHidden();
    if (name === 'docs.html') {
      await page.fill('#search', 'zzxy');
      await expect(page.locator('#matches')).toContainText('No matches');
      await page.fill('#search', 'paste');
      await expect(page.locator('#insert')).toBeVisible();
      await page.goto(canonical + 'docs.html#microphone');
      await expect(page.locator('#microphone')).toHaveAttribute('open', '');
    }
    if (name === 'getting-started.html') {
      for (const box of await page.locator('.step input').all()) await box.check();
      await expect(page.locator('#done')).toHaveText('All set!');
    }
    if (name === 'compare.html') {
      await expect(page.locator('#result')).toHaveText('50 min saved');
      await page.press('#review', 'End');
      await expect(page.locator('#result')).toHaveText('225 min extra');
      await page.press('#words', 'Home');
      await expect(page.locator('#result')).toHaveText('About even');
      await page.click('#reset-speed');
      await expect(page.locator('#result')).toHaveText('50 min saved');
    }
    if (name === 'download.html') {
      const href = await page.getAttribute('#install', 'href');
      expect(href).toContain('/releases/download/v');
      const hash = await readFile('release/website/' + href.split('/').pop() + '.sha256', 'utf8');
      await expect(page.locator('#digest')).toHaveText(hash.split(' ')[0]);
      await page.evaluate(() =>
        document.querySelector('#install').addEventListener('click', (e) => e.preventDefault()),
      );
      await page.click('#install');
      await expect(page.locator('#next')).toBeVisible();
    }
  }
  await page.goto(canonical);
  const buttons = page.locator('a[download][href$=".exe"]');
  await expect(buttons).toHaveCount(5);
  for (const button of await buttons.all()) {
    await expect(button).toHaveAttribute('href', target);
    const pending = page.waitForEvent('download', { timeout: 10000 });
    await button.click();
    expect((await pending).suggestedFilename()).toBe(installer);
    expect(page.url()).toBe(canonical);
    await expect(page.locator('#install-guide')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#install-guide')).toBeHidden();
  }
  expect(errors).toEqual([]);
  await page.close();
  console.log(
    'Seven library pages, nested 404, metadata, setup, search, download guidance and calculator passed.',
  );
}
