import { test, expect, _electron as electron } from '@playwright/test';
import path from 'node:path';
import fs from 'node:fs';
test('Razorpay hands off fixed and custom amounts to the browser', async () => {
  test.skip(
    process.env.SITE_RAZORPAY_PAGE !== 'https://rzp.io/l/test-only' ||
      process.env.SITE_RAZORPAY_71 !== 'https://rzp.io/rzp/coffee-test',
    'Requires the test-only Razorpay build',
  );
  const app = await electron.launch({
    args: ['.'],
    env: { ...process.env, GUPSHUP_TEST_DATA: fs.mkdtempSync(path.resolve('.local/checkout-')) },
  });
  try {
    const main = () => app.windows().find((w) => w.url().startsWith('file:') && !w.url().includes('#'));
    await expect.poll(() => !!main(), { timeout: 35000 }).toBe(true);
    const p = main()!;
    await app.evaluate(({ shell }) => {
      Object.defineProperty(shell, 'openExternal', {
        configurable: true,
        value: async (url: string) => {
          process.env.TEST_CHECKOUT_URL = url;
        },
      });
    });
    await p.getByText('Set up later', { exact: true }).click({ timeout: 30000 });
    await p.getByRole('button', { name: 'Support & feedback', exact: true }).click();
    const checkout = p.getByRole('button', { name: /Continue to Razorpay/ });
    const url = () => app.evaluate(() => process.env.TEST_CHECKOUT_URL);
    await expect(checkout).toContainText('₹71');
    await checkout.click();
    await expect.poll(url).toBe('https://rzp.io/rzp/coffee-test');
    await p.getByRole('button', { name: /Custom amount/ }).click();
    await p.getByLabel('Amount in whole rupees').fill('1111');
    await expect(checkout).toContainText('₹1,111');
    await checkout.click();
    await expect.poll(url).toBe('https://rzp.io/l/test-only');
    await expect(p.locator('.sponsor-request')).toBeVisible();
  } finally {
    await app.close();
  }
});
