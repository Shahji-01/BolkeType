import { chromium, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import { stat, readFile, mkdir } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { createHash } from 'node:crypto';
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
});
try {
  const issues = [];
  const page = await browser.newPage();
  let closingFilm = false;
  page.on('requestfailed', (req) => {
    if (
      closingFilm &&
      req.url().endsWith('/next-monday.mp4') &&
      req.failure()?.errorText === 'net::ERR_ABORTED'
    )
      return;
    issues.push(req.url() + ' ' + req.failure()?.errorText);
  });
  page.on('request', (req) => {
    if (!req.url().startsWith('file:')) issues.push(req.url());
  });
  page.on('pageerror', (e) => issues.push(e.message));
  await mkdir('docs/previews', { recursive: true });
  for (const width of [1440, 1024, 900, 768, 390, 320]) {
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
      await page.evaluate(async () => {
        await Promise.all(
          document
            .getAnimations()
            .filter((a) => a.effect.getTiming().iterations !== Infinity)
            .map((a) => a.finished),
        );
      });
      const sampleWave = () =>
        page.locator('.horizon canvas').evaluate((canvas) => {
          const pixels = canvas
            .getContext('2d')
            .getImageData(Math.floor(canvas.width * 0.14), 0, 1, canvas.height).data;
          return pixels.findIndex((value) => value > 0);
        });
      await expect.poll(sampleWave).toBeGreaterThan(0);
      const initial = await sampleWave();
      await expect.poll(sampleWave).not.toBe(initial);
      await page.screenshot({ path: 'docs/previews/website-' + width + '.png' });
      await page.screenshot({ path: '.local/full-' + width + '.png', fullPage: true });
    }
    await expect(page.locator('.hero [data-host]')).toHaveCount(1);
    await expect(page.locator('.hero [data-host]')).toHaveAttribute('data-host', 'Byte');
    await expect(page.locator('#features [data-host="Switch"]')).toBeVisible();
    await expect(page.locator('#faq [data-host="Dot"]')).toBeVisible();

    await expect(page.locator('video')).not.toHaveAttribute('src', /.+/);
    closingFilm = false;
    await page.locator('.film-button').click();
    await expect(page.locator('#film')).toBeVisible();
    await expect.poll(() => page.locator('video').evaluate((v) => v.currentTime)).toBeGreaterThan(0);
    closingFilm = true;
    await page.keyboard.press('Escape');
    await expect(page.locator('video')).not.toHaveAttribute('src', /.+/);
    await page.locator('#try-voice').click();
    await page.locator('#spoken').fill('Hey Priya, um, share the notes.');
    await expect(page.locator('#cleaned')).toHaveText('Hey Priya, share the notes.');
    await page.locator('#erase').click();
    await expect(page.locator('#copy-demo')).toBeDisabled();
    await page.keyboard.press('Escape');
    await expect(page.locator('#playground')).not.toBeVisible();
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    const crew = page.locator('.crew');
    await expect(page.locator('.hero')).toHaveClass(/flowing/);
    if (width === 1440) {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await expect(page.locator('.hero')).not.toHaveClass(/flowing/);
      await expect(page.locator('#auto-chat')).toHaveText('Play banter');
      await page.emulateMedia({ reducedMotion: 'no-preference' });
    }
    await crew.locator('.lineup').scrollIntoViewIfNeeded();
    const current = crew.locator('[data-speaking]');
    await expect(current).toHaveAttribute('data-buddy', 'Byte');
    if (width === 390 || width === 1440) {
      await expect(current).toHaveAttribute('data-buddy', 'Switch');
      await expect(current).toHaveAttribute('data-buddy', 'Dot');
    }
    await crew.locator('#auto-chat').click();
    await expect(current).toHaveCount(0);
    await expect(crew.locator('#auto-chat')).toHaveText('Play banter');

    if (width === 1440 || width === 390)
      await crew.screenshot({
        path: 'docs/previews/companions-site-' + width + '.png',
        animations: 'disabled',
      });
    for (const name of ['Switch', 'Dot', 'Byte']) {
      const button = page.locator('[data-buddy="' + name + '"]');
      await button.click();
      await expect(page.locator('.scene')).toHaveAttribute('data-companion', name);
      await expect(page.locator('.crew-note a')).toContainText('Try ' + name);
      const first = await button.locator('.quip').textContent();
      await button.click();
      await expect(button.locator('.quip')).not.toHaveText(first);
      await expect(page.locator('.crew-note span')).toContainText(
        await button.locator('.quip').textContent(),
      );
      if (name === 'Switch' && (width === 1440 || width === 390)) {
        const speaker = crew.locator('[data-speaking]');
        await expect(speaker).toHaveAttribute('data-buddy', 'Switch');
        await expect(speaker).toHaveAttribute('data-buddy', 'Dot');
        await expect(speaker).toHaveAttribute('data-buddy', 'Byte');
        await expect(page.locator('.crew-note span')).toContainText('Maine suna hi nahi.');
      }
    }
    for (const companion of ['Switch', 'Dot', 'Byte']) {
      await page.locator('[data-model="' + companion + '"]').click();
      await expect(page.locator('[data-buddy="' + companion + '"]')).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('.scene img')).toHaveAttribute('src', companion.toLowerCase() + '.webp');
      await page.locator('.scene img').evaluate((img) => img.decode());
    }
    await crew.locator('#auto-chat').click();
    await expect(crew.locator('[data-speaking]')).toHaveCount(1);
    await page.locator('header').scrollIntoViewIfNeeded();
    await expect(page.locator('nav a[href="docs.html"]')).toHaveCount(0);
    await expect(page.locator('footer a[href="docs.html"]')).toHaveText('Documentation');
    await expect(crew.locator('[data-speaking]')).toHaveCount(0);
    if (width <= 1020) {
      await page.locator('.menu').click();
      await expect(page.locator('nav')).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.locator('nav')).toBeHidden();
    }
    for (const [host, reply] of [
      ['Switch', 'Chai break?'],
      ['Byte', 'Namaste!'],
      ['Dot', 'Mic on hai!'],
    ]) {
      const greeter = page.locator('[data-host="' + host + '"]');
      if (width === 1440 || width === 390)
        await greeter
          .locator('..')
          .screenshot({ path: '.local/' + host + width + '.png', animations: 'disabled' });
      await greeter.locator('button').click();
      await expect(greeter.locator('.hi')).toHaveText(reply);
    }
    for (const [i, part] of ['report', 'VS Code', 'Shopping', 'ID'].entries()) {
      await page.locator('[data-scene="' + i + '"]').click();
      await expect(page.locator('#reply')).toContainText(part);
    }
    await page.locator('.scene .pet').click();
    await expect(page.locator('.scene small')).toHaveText('You made my day!');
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
    const support = page.locator('#support-root');
    await support.scrollIntoViewIfNeeded();
    await support.getByRole('button', { name: /Sponsor the project/ }).click();
    await expect(support.locator('.sponsor-request')).toBeVisible();
    await expect(support.locator('.sponsor-wall li bdi')).toHaveText(
      JSON.parse(await readFile('apps/website/sponsors.json', 'utf8')).map((s) =>
        typeof s === 'string' ? s : s.name,
      ),
    );
    await expect(support.getByRole('button', { name: /coffee/ })).toContainText('₹71');
    await support.getByRole('button', { name: /Custom amount/ }).click();
    await support.getByLabel('Amount in whole rupees').fill('0');
    await expect(support.locator('.sponsor-request')).toHaveCount(0);
    await expect(support.getByLabel('Amount in whole rupees')).toHaveAttribute('aria-invalid', 'true');
    await support.getByLabel('Amount in whole rupees').fill('1234');
    await expect(support.locator('.sponsor-request')).toBeVisible();
    await expect(support.getByRole('button', { name: /Custom amount/ })).toContainText('₹1,234');
    await support.getByRole('button', { name: /coffee/ }).click();
    await support.getByLabel('Topic').selectOption('Custom request');
    await expect(support.locator('button.support-action').last()).toBeDisabled();
    await support.getByLabel('Your message').fill('Add हिन्दी & English?');
    await page.evaluate(() => {
      window.open = (url) => {
        window.testDraft = String(url);
        return null;
      };
    });
    await support.locator('form button.support-action').click();
    const draft = new URL(await page.evaluate(() => window.testDraft));
    expect(draft.searchParams.get('body')).toBe('Add हिन्दी & English?');
    expect(draft.searchParams.get('title') || draft.searchParams.get('subject')).toContain('Custom request');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    if (width === 1440 || width === 390)
      await support.screenshot({ path: '.local/support-' + width + '.png' });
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
  await full.locator('#support-root').scrollIntoViewIfNeeded();
  await full.locator('.support-gifts').waitFor();
  await full.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await full.screenshot({ path: 'docs/previews/website-full.png', fullPage: true });
  const links = await page.locator('a').evaluateAll((els) => els.map((el) => el.getAttribute('href')));
  for (const url of new Set(links)) {
    if (url.startsWith('#')) await expect(page.locator(url)).toHaveCount(1);
    else if (url.startsWith('https://')) {
      const share = new URL(url);
      expect(['www.linkedin.com', 'twitter.com']).toContain(share.hostname);
      expect(share.searchParams.get('url')).toMatch(
        /^https:\/\/bolketype\.shahji\.dev\/\?utm_source=(x|linkedin)$/,
      );
    } else expect((await stat('release/website/' + url)).size).toBeGreaterThan(0);
  }
  for (const name of ['privacy', 'terms']) {
    await page.goto(pathToFileURL('release/website/' + name + '.html').href);
    await expect(page.locator('main h1')).toBeVisible();
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', new RegExp(name + '[.]html$'));
  }
  const exe = links.find((url) => url.endsWith('.exe'));
  const hash = createHash('sha256');
  for await (const chunk of createReadStream('release/website/' + exe)) hash.update(chunk);
  expect(hash.digest('hex')).toBe(
    (await readFile('release/website/' + exe + '.sha256', 'utf8')).split(' ')[0],
  );
  await page.goto(pathToFileURL('release/website/pocket.html').href);
  await page.locator('textarea').fill('Test note · नमस्ते');
  await page.locator('#pass').fill('temporary test value only');
  const download = page.waitForEvent('download', { timeout: 10000 });
  await page.locator('#save').click();
  const encrypted = await readFile(await (await download).path());
  expect(encrypted.includes('Test note')).toBe(false);
  await page.locator('#clear').click();
  const upload = () =>
    page
      .locator('#file')
      .setInputFiles({ name: 'example.byte', mimeType: 'application/octet-stream', buffer: encrypted });
  await page.locator('#pass').fill('wrong test value only');
  await upload();
  await expect(page.locator('output')).toContainText('Incorrect');
  await page.locator('#pass').fill('temporary test value only');
  await upload();
  await expect(page.locator('textarea')).toHaveValue('Test note · नमस्ते');
  console.log('Pocket encrypted export, rejection and import passed');
  await page.locator('#record').click();
  await expect(page.locator('#record')).toHaveText('Stop recording');
  await page.waitForTimeout(1350);
  await page.locator('#record').click();
  await expect(page.locator('#clip')).toBeEnabled();
  await page.locator('#pass').fill('test audio only please');
  const saved = page.waitForEvent('download', { timeout: 10000 });
  await page.locator('#clip').click();
  const voice = await readFile(await (await saved).path());
  expect(voice.subarray(0, 4).toString()).toBe('GL02');
  expect(voice.includes('RIFF')).toBe(false);
  console.log('Encrypted Pocket recording passed');
  expect(issues).toEqual([]);
  console.log('Local navigation, installer checksum and assets passed.');
} finally {
  await browser.close();
}
