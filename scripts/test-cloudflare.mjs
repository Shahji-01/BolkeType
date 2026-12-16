// Run against the production-configured local output. Intercept every browser request.
import { chromium, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { Miniflare, Response, convertV4MiniflareOptions } from 'miniflare';

const root = 'release/cloudflare';
const origin = 'https://bolketype.shahji.dev';
expect(JSON.parse(await readFile(root + '/_routes.json', 'utf8')).include).toEqual(['/api/*']);
const browser = await chromium.launch({ channel: 'chrome' });
const token = 'local-test'.repeat(5);
const mf = new Miniflare(
  convertV4MiniflareOptions({
    modules: true,
    scriptPath: '.local/cf-worker/index.js',
    compatibilityDate: '2026-01-01',
    d1Databases: ['DB'],
    bindings: {
      PAYMENT_ENV: 'production',
      BOLKE_ADMIN_TOKEN: token,
      BREVO_API_KEY: 'fixture',
      RAZORPAY_KEY_ID: 'rzp_live_fixture',
      RAZORPAY_KEY_SECRET: 'fixture',
      SUPPORT_ALERT_FROM: 'support@example.org',
      SUPPORT_ALERT_EMAIL: 'owner@gmail.com',
    },
    outboundService: async (req) => {
      if (req.url === 'https://api.razorpay.com/v1/payments/pay_Test')
        return Response.json({ id: 'pay_Test', amount: 100, status: 'captured', currency: 'INR' });
      if (req.url.startsWith('https://api.github.com/')) return Response.json([]);
      if (req.url === 'https://api.brevo.com/v3/smtp/email') {
        const payload = await req.json();
        if (payload.to[0].email === 'visitor@example.org')
          expect(payload.htmlContent).toContain('Thank you, Sia!');
        return Response.json({ messageId: 'test' }, { status: 201 });
      }
      throw Error('Unexpected provider request');
    },
  }),
);
try {
  const db = await mf.getD1Database('DB');
  for (const sql of (await readFile('migrations/0001_contributions.sql', 'utf8'))
    .split(';')
    .filter((t) => t.trim()))
    await db.prepare(sql).run();
  const page = await browser.newPage({ serviceWorkers: 'block', reducedMotion: 'reduce' });
  page.setDefaultTimeout(6000);
  let calls = 0;
  let attempts = 0;
  const pagesOrigin = 'https://bolketype.pages.dev';
  const revisions = new Map();
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (![origin, pagesOrigin].includes(url.origin)) return route.abort();
    if (['/demo.js', '/support.js'].includes(url.pathname)) revisions.set(url.pathname, url.search);
    if (['/api/feedback', '/api/metrics', '/api/admin'].includes(url.pathname)) {
      const req = route.request();
      const result = await mf.dispatchFetch(req.url(), {
        method: req.method(),
        headers: { ...req.headers(), 'cf-connecting-ip': '192.0.2.1' },
        body: req.postData() ?? undefined,
      });
      if (url.pathname === '/api/feedback' && ++attempts === 1) return route.abort();
      return route.fulfill({
        status: result.status,
        headers: Object.fromEntries(result.headers),
        body: await result.text(),
      });
    }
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
  expect(revisions.get('/demo.js')).toMatch(/^\?v=[a-f0-9]{16}$/);
  expect(revisions.get('/support.js')).toBe(revisions.get('/demo.js'));
  for (const [index, id] of ['y0dHZk3B', 'rIQraf2', 'PjEza86', 'iMXx8hu', 'dKaqphwZ'].entries()) {
    await page.locator('.gift-list button').nth(index).click();
    if (index === 4) await page.getByPlaceholder('Enter amount').fill('555');
    await page.getByRole('button', { name: /Continue to Razorpay/ }).click();
    expect(await page.evaluate(() => window.clicked)).toBe('https://rzp.io/rzp/' + id);
  }
  await page.locator('#support-root a[href="refunds.html"]').click();
  await expect(page.locator('h1')).toHaveText('Refunds and cancellations');
  await page.goto(origin + '/?utm_source=producthunt#support');
  const clickEvent = page.waitForResponse((r) => r.url() === origin + '/api/metrics');
  await page
    .locator('a.get-app')
    .first()
    .evaluate((link) => {
      link.addEventListener('click', (e) => e.preventDefault(), { once: true });
      link.click();
    });
  expect((await clickEvent).status()).toBe(200);
  await expect(page.locator('#install-guide')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#install-guide')).toBeHidden();
  const message = page.locator('#support-root textarea');
  const send = page.getByRole('button', { name: 'Send message', exact: true });
  await message.click();
  await expect(message).toBeFocused();
  await message.pressSequentially('Private question <sample>');
  await expect(send).toBeEnabled();
  await page.getByLabel('Your name (optional)', { exact: true }).fill('Sia Rao');
  await expect(message).toHaveValue('Private question <sample>');
  await send.click();
  expect(attempts).toBe(0);
  await page.getByPlaceholder('you@example.com').fill('visitor@example.org');
  await send.click();
  await expect(page.getByText(/Delivery couldn’t be confirmed/)).toBeVisible();
  await expect(message).toHaveValue('Private question <sample>');
  await send.click();
  await expect(page.getByText(/Message received/)).toBeVisible();
  await expect(message).toHaveValue('');
  await page.goto(origin + '/api/admin');
  await page.fill('#token', token);
  await page.click('#enter button');
  await page.click('nav [data-view="Inbox"]');
  await expect(page.locator('#messages article')).toHaveCount(1);
  await expect(page.locator('#messages')).toContainText('Private question <sample>');
  await expect(page.locator('#messages')).toContainText('Sia Rao');
  await expect(page.locator('#messages a')).toHaveAttribute('href', /^mailto:visitor@example\.org\?/);
  await page.getByRole('button', { name: 'Branded reply' }).click();
  await expect(page.locator('#recipient')).toHaveValue('visitor@example.org');
  await page.locator('#letter').fill('Thank you, Sia!');
  await page.getByRole('button', { name: 'Review email' }).click();
  await expect(page.locator('#mailBody')).toContainText('Thank you, Sia!');
  await page.locator('#sendMail').click();
  await expect(page.locator('#msg')).toHaveText('Email accepted by Brevo.');
  await page.locator('#compose').click();
  await page.locator('#kind').selectOption('consent');
  await expect(page.locator('#letter')).toHaveValue(/sponsor wall/);
  await page.locator('#dismissMail').click();
  await page.getByRole('button', { name: 'Resolve', exact: true }).click();
  await expect(page.locator('#mailTitle')).toContainText('0 open');
  await page.click('nav [data-view="Activity"]');
  await page.fill('#traceId', 'pay_Test');
  await page.click('#traceForm button');
  await expect(page.locator('#trace')).toContainText('captured');
  await expect(page.locator('#trace')).toContainText('Missing');
  await expect(page.locator('#mailMode')).toContainText('Off');
  page.once('dialog', (dialog) => dialog.accept());
  await page.locator('#mailSwitch').click();
  await expect(page.locator('#mailMode')).toContainText('Active since');
  page.once('dialog', (dialog) => dialog.accept());
  await page.locator('#mailSwitch').click();
  await expect(page.locator('#mailMode')).toContainText('Off');
  await page.click('nav [data-view="Insights"]');
  await expect(page.locator('#downloads')).toContainText('Windows downloads');
  await expect(page.locator('#sources')).toContainText('producthunt');
  await page.setInputFiles('#searchReport', {
    name: 'Chart.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from('Date,Clicks,Impressions,CTR,Position\n2026-12-01,3,10,30%,4.5'),
  });
  await expect(page.locator('#organic')).toContainText('30.0%');
  await page.fill('#ideaTitle', 'Voice bookmarks');
  await page.click('#publishIdea button');
  await expect(page.locator('#ideas')).toContainText('Voice bookmarks');
  await page.click('#insights summary');
  for (const width of [360, 820, 1280]) {
    await page.setViewportSize({ width, height: 820 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    if (process.env.CAPTURE_INSIGHTS) await page.evaluate(() => window.scrollTo(0, 0));
    if (process.env.CAPTURE_INSIGHTS)
      await page.screenshot({ path: '.local/insights-' + width + '.png', fullPage: true });
  }
  await page.goto(origin + '/#support');
  await page.click('#roadmap summary');
  await page.click('#roadmap button');
  await expect(page.locator('#roadmap button')).toHaveText('Voted ✓');
  await expect(page.locator('#roadmap button')).toBeDisabled();
  await page.goto(pagesOrigin + '/#support');
  await page.locator('#support-root').scrollIntoViewIfNeeded();
  await message.fill('Test from Pages');
  await page.getByPlaceholder('you@example.com').fill('second@example.org');
  await send.click();
  await expect(page.getByText(/Message received/)).toBeVisible();
  expect(await db.prepare('SELECT count(*) AS n FROM support_messages').first('n')).toBe(2);
  console.log('Feedback through the compiled Worker, failed response, deduplicated retry and inbox passed.');
  console.log('Lazy sponsor wall, five hosted destinations and refund policy passed.');
} finally {
  await browser.close();
  await mf.dispose();
}
