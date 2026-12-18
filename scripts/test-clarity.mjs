// Serve the built site from disk and intercept every request, including the Clarity tag.
import { chromium, expect } from '@playwright/test';
import { readFile, readdir } from 'node:fs/promises';
const dir = 'release/cloudflare/';
const origin = 'https://bolketype.shahji.dev';
const home = await readFile(dir + 'index.html', 'utf8');
const project = home.match(/data-project="([a-z0-9]+)"/)?.[1];
expect(project).toBeTruthy();
for (const f of await readdir(dir)) {
  if (f.endsWith('.html') && f !== 'index.html')
    expect(await readFile(dir + f, 'utf8')).not.toContain('landing-consent-');
}
const browser = await chromium.launch({ channel: 'chrome' });
try {
  const page = await browser.newPage({ viewport: { width: 375, height: 740 } });
  const tags = [];
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.host.endsWith('clarity.ms')) {
      tags.push(url.href);
      return route.fulfill({
        contentType: 'application/javascript',
        body: 'window.testQueue = window.clarity.q;',
      });
    }
    if (![origin, 'https://bolketype.pages.dev', 'https://admin.bolketype.shahji.dev'].includes(url.origin))
      return route.abort();
    if (route.request().isNavigationRequest()) return route.fulfill({ contentType: 'text/html', body: home });
    const file = url.pathname.split('/').pop();
    if (!file.startsWith('landing-consent-') && !file.endsWith('.css')) return route.abort();
    return route.fulfill({ path: dir + file });
  });
  await page.goto(origin);
  await expect(page.locator('#analytics-choice')).toBeVisible();
  await page.click('#analytics-no');
  await page.reload();
  await expect(page.locator('#analytics-choice')).toBeHidden();
  expect(tags).toHaveLength(0);
  await page.click('#analytics-settings');
  await page.click('#analytics-yes');
  await page.waitForFunction(() => window.testQueue);
  expect(tags).toEqual(['https://www.clarity.ms/tag/' + project]);
  expect(await page.evaluate(() => window.testQueue)).toEqual([
    ['consentv2', { ad_Storage: 'denied', analytics_Storage: 'granted' }],
  ]);
  for (const selector of ['body', '#support', '#playground', '#demo'])
    await expect(page.locator(selector)).toHaveAttribute('data-clarity-mask', 'true');
  for (const path of [
    '/api/admin',
    '/login',
    '/privacy.html',
    '/api/razorpay',
    '/?token=test',
    '/#access_token=test',
    'https://bolketype.pages.dev/',
    'https://admin.bolketype.shahji.dev/',
  ]) {
    await page.goto(path.startsWith('/') ? origin + path : path);
    await expect(page.locator('#analytics-settings')).toBeHidden();
  }
  expect(tags).toHaveLength(1);
  await page.goto(origin);
  await page.waitForFunction(() => window.testQueue);
  await page.click('#analytics-settings');
  await Promise.all([page.waitForNavigation(), page.click('#analytics-no')]);
  expect(tags).toHaveLength(2);
  await page.addInitScript(() => Object.defineProperty(navigator, 'globalPrivacyControl', { value: true }));
  await page.reload();
  await expect(page.locator('#analytics-settings')).toBeHidden();
  expect(tags).toHaveLength(2);
  console.log('Consent, revocation, masking, private routes, alternate origins and GPC passed.');
} finally {
  await browser.close();
}
