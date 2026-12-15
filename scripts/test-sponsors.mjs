import { build } from 'esbuild';
import { readFile } from 'node:fs/promises';
import { chromium, expect } from '@playwright/test';

// In-memory test only. No checkout, real email client or public sponsor data.
const bundle = await build({
  stdin: {
    resolveDir: process.cwd(),
    loader: 'tsx',
    contents: `
      import {createRoot} from 'react-dom/client';
      import {SupportPanel} from './packages/shared/SupportPanel';
      import {destination} from './packages/shared/support';
      destination.email='support@example.org';
      destination.paymentPage='https://example.org';
      window.useRazorpay=()=>Object.assign(destination,{paymentPage:'',razorpay:{custom:'https://rzp.io/l/test-only',fixed:{71:'https://rzp.io/rzp/coffee-test'}}});
      window.useTestQR=()=>Object.assign(destination,{razorpay:undefined,paymentPage:'',upi:'example@test',payee:'Test Studio'});
      createRoot(document.body).render(<SupportPanel sponsors={['Test Studio',{name:'आशा',since:2026}]} />);
    `,
  },
  bundle: true,
  jsx: 'automatic',
  write: false,
});
const browser = await chromium.launch({ channel: 'chrome' });
try {
  const page = await browser.newPage();
  await page.setContent('<html><body></body></html>');
  await page.addStyleTag({ path: 'apps/website/site.css' });
  await page.addStyleTag({ path: 'packages/shared/support.css' });
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  const names = page.locator('.sponsor-wall li bdi');
  await expect(names).toHaveText(['Test Studio', 'आशा']);
  await page.locator('.sky-directory li button').last().click();
  for (const [name, width, height] of [
    ['Download badge', 900, 900],
    ['Save thank-you card', 1200, 630],
  ]) {
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name }).click();
    const png = await readFile(await (await download).path());
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([width, height]);
  }
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'canShare', { value: () => true });
    Object.defineProperty(navigator, 'share', { value: ({ files }) => (document.title = files[0].name) });
  });
  await page.getByRole('button', { name: /Share card/ }).click();
  await expect(page).toHaveTitle('BolKe-Type-thanks.png');
  const preview = page.locator('#preview-alias');
  const anonymous = page.getByLabel('Stay anonymous');
  await preview.fill('Asha Roy');
  await expect(page.locator('.sky-pass bdi')).toHaveText('Asha Roy');
  await expect(page.locator('.monogram span')).toHaveText('AR');
  await expect(names).toHaveText(['Test Studio', 'आशा']);
  await anonymous.check();
  await expect(preview).toHaveValue('');
  await page.locator('.wall-action').click();
  await expect(page.locator('.sponsor-request details')).toHaveCount(0);
  await anonymous.uncheck();
  await preview.fill('Asha Roy');
  await page.locator('.wall-action').click();
  await page.getByText('Already paid?', { exact: false }).click();
  const input = page.getByLabel('Public name or alias');
  const consent = page.locator('.sponsor-opt input');
  await expect(input).toHaveValue('Asha Roy');
  const review = page.getByRole('button', { name: /Review private email/ });
  await input.fill('आशा');
  await expect(review).toBeDisabled();
  await consent.check();
  await expect(review).toBeEnabled();
  await preview.fill('New Alias');
  await preview.fill('आशा');
  await page.getByText('Already paid?', { exact: false }).click();
  await expect(consent).not.toBeChecked();
  await consent.check();
  await input.fill('Test Studio');
  await expect(consent).not.toBeChecked();
  await expect(review).toBeDisabled();
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
  for (const tier of [1, 2, 3, 4, 0]) {
    await page.locator('.gift-list button').nth(tier).click();
    await expect(page.locator('.support-gifts .gift-byte')).toHaveAttribute('data-tier', String(tier));
    if (tier === 4) {
      await page.getByPlaceholder('Enter amount').fill('1234');
      await expect(page.locator('.support-gifts .gift-byte')).toHaveAttribute('data-tier', '3');
    }
  }
  await expect(review).toHaveCount(0);
  await page.evaluate(() => {
    window.open = (url) => {
      window.checkout = url;
      return null;
    };
  });
  await page.getByRole('button', { name: /Open payment page/ }).click();
  expect(await page.evaluate(() => window.checkout)).toBe('https://example.org');
  await page.evaluate(() => {
    window.useRazorpay();
  });
  await page.locator('.gift-list button').nth(1).click();
  await page.locator('.gift-list button').first().click();
  const checkout = page.getByRole('button', { name: /Continue to Razorpay/ });
  await expect(checkout).toContainText('₹71');
  await expect(page.getByText('Copy amount')).toHaveCount(0);
  await checkout.click();
  expect(await page.evaluate(() => window.checkout)).toBe('https://rzp.io/rzp/coffee-test');
  await page.getByRole('button', { name: /Custom amount/ }).click();
  await page.getByPlaceholder('Enter amount').fill('0');
  await expect(checkout).toBeDisabled();
  await page.getByPlaceholder('Enter amount').fill('1234');
  await expect(page.locator('.razorpay-info')).toContainText('Enter ₹1,234');
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (value) => {
          window.amount = value;
        },
      },
    });
  });
  await page.getByRole('button', { name: 'Copy amount' }).click();
  expect(await page.evaluate(() => window.amount)).toBe('1234');
  await checkout.click();
  expect(await page.evaluate(() => window.checkout)).toBe('https://rzp.io/l/test-only');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await page.evaluate(() => {
    window.useTestQR();
  });
  await page.locator('.gift-list button').nth(3).click();
  await page.getByRole('button', { name: /Show UPI QR/ }).click();
  await expect(page.locator('.support-qr img')).toHaveAttribute('src', /^data:image\/png/);
  const upi = new URL(await page.locator('.support-qr a').getAttribute('href'));
  expect(upi.searchParams.get('am')).toBe('1111.00');
  expect(upi.searchParams.get('pa')).toBe('example@test');
  await page.locator('.gift-list button').first().click();
  await expect(page.locator('.support-qr')).toHaveCount(0);
  console.log('Sponsor display, consent and amount switching passed.');
} finally {
  await browser.close();
}
