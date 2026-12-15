import { chromium, expect } from '@playwright/test';
import { dashboard } from '../services/contributions/dashboard.mjs';

const browser = await chromium.launch({ channel: 'chrome' });
try {
  for (const width of [390, 1320]) {
    const p = await browser.newPage({ viewport: { width, height: 840 } });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    const url = 'https://bolketype.shahji.dev/api/admin';
    const calls = [];
    const token = 'fixture'.repeat(8);
    await p.route('**/*', async (route) => {
      const req = route.request();
      if (req.url() !== url) return route.abort();
      if (req.method() === 'GET')
        return route.fulfill({ contentType: 'text/html', body: dashboard('testnonce') });
      if (req.headers().authorization !== 'Bearer ' + token)
        return route.fulfill({ status: 401, json: { error: 'Check your admin token.' } });
      const { action } = req.postDataJSON();
      calls.push(action);
      return route.fulfill({
        json: {
          page: 0,
          next: false,
          matched: 2,
          today: 20800,
          days: 30,
          trend: [{ day: 20800, total: 200, count: 2 }],
          mix: [{ tier: 0, total: 200, count: 2 }],
          message: 'Updated',
          summary: { captures: 2, total: 200, sponsors: 0, singles: 2, blocked: 0 },
          sync: [],
          rows: [
            { ref: '0123456789', amount: 100, recorded: 1767225600 },
            { ref: 'abc123abcd', amount: 100, recorded: 1767225600 },
          ],
        },
      });
    });
    await p.goto(url);
    await p.fill('#token', token);
    await p.click('#enter button');
    await expect(p.locator('#singles')).toHaveText('2');
    await p.click('#sync');
    await p.click('#manageBtn');
    await p.fill('#pid', 'pay_example');
    await p.fill('#rupees', '1');
    await p.click('#submit');
    await p.click('#manageBtn');
    await p.selectOption('#action', 'approve');
    await p.fill('#pid', 'pay_sponsor');
    await p.fill('#rupees', '1111');
    await p.fill('#alias', 'Example');
    await p.fill('#email', 'person@example.org');
    await p.check('#consent');
    await p.check('#confirmed');
    await p.click('#submit');
    await expect(p.locator('#drawer')).toBeHidden();
    expect(calls).toEqual(['report', 'sync', 'verify', 'approve']);
    expect(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
    await p.screenshot({ path: '.local/admin-' + width + '.png', fullPage: true });
    await p.click('nav [data-view="Payments"]');
    await p.fill('#search', 'abc123');
    await expect.poll(() => calls.length).toBeGreaterThanOrEqual(6);
    const file = p.waitForEvent('download');
    await p.click('#download');
    expect((await file).suggestedFilename()).toBe('bolke-ledger.csv');
    await p.click('#lock');
    await expect(p.locator('#token')).toBeVisible();
    expect(errors).toEqual([]);
    await p.close();
  }
  console.log('Dashboard browser checks passed at 390 and 1320 pixels.');
} finally {
  await browser.close();
}
