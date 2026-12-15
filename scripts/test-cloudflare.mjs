// Run against the production-configured local output. Intercept every browser request.
import { chromium, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const root = 'release/cloudflare';
const origin = 'https://bolketype.shahji.dev';
expect(JSON.parse(await readFile(root + '/_routes.json', 'utf8')).include).toEqual(['/api/*']);
const browser = await chromium.launch({ channel: 'chrome' });
try {
  const page = await browser.newPage({ serviceWorkers: 'block', reducedMotion: 'reduce' });
  page.setDefaultTimeout(6000);
  let calls = 0;
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname === '/api/sponsors') {
      calls++;
      return route.fulfill({ json: [{ name: 'Sponsor Example', since: 2026 }] });
    }
    const file = url.pathname === '/' ? '/index.html' : url.pathname;
    return route.fulfill({ path: root + file }).catch(() => route.abort());
  });
  await page.addInitScript(() => {
    window.open = (url) => {
      window.clicked = url;
      return null;
    };
  });
  await page.goto(origin);
  await expect(page.locator('#support-root')).toBeAttached();
  expect(calls).toBe(0);
  await page.locator('#support-root').scrollIntoViewIfNeeded();
  await expect(page.locator('.sponsor-wall')).toContainText('Sponsor Example');
  expect(calls).toBe(1);
  for (const [index, id] of ['y0dHZk3B', 'rIQraf2', 'PjEza86', 'iMXx8hu', 'dKaqphwZ'].entries()) {
    await page.locator('.gift-list button').nth(index).click();
    if (index === 4) await page.getByPlaceholder('Enter amount').fill('555');
    await page.getByRole('button', { name: /Continue to Razorpay/ }).click();
    expect(await page.evaluate(() => window.clicked)).toBe('https://rzp.io/rzp/' + id);
  }
  await page.locator('#support-root a[href="refunds.html"]').click();
  await expect(page.locator('h1')).toHaveText('Refunds and cancellations');
  console.log('Lazy sponsor wall, five hosted destinations and refund policy passed.');
} finally {
  await browser.close();
}
