import { build } from 'esbuild';
import { chromium, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
const result = await build({
  entryPoints: ['packages/shared/pair.ts'],
  bundle: true,
  write: false,
  globalName: 'ByteTest',
  format: 'iife',
});
const browser = await chromium.launch({ channel: 'chrome' });
try {
  const a = await browser.newPage(),
    b = await browser.newPage();
  for (const page of [a, b]) {
    page.on('pageerror', (e) => console.error(e));
    await page.goto(pathToFileURL('release/website/pocket.html').href);
    await page.evaluate(result.outputFiles[0].text + ';window.ByteTest=ByteTest;void 0');
    await page.evaluate((host) => {
      document.body.replaceChildren();
      window.ByteTest.pair(
        document.body,
        () => (host ? 'hello' : 'नमस्ते'.repeat(3000)),
        (msg) => {
          window.received = typeof msg === 'string' ? msg : msg.byteLength;
        },
        host
          ? undefined
          : () => {
              const audio = new Uint8Array(1440044);
              audio.set([82, 73, 70, 70]);
              return audio.buffer;
            },
      );
    }, page === a);
  }
  const button = (page, name) => page.getByRole('button', { name, exact: true });
  await button(a, 'Create pairing code').click();
  for (const [from, to] of [
    [a, b],
    [b, a],
  ]) {
    const code = from.getByLabel('Your pairing text');
    await expect(code).toHaveValue(/^BP1/, { timeout: 8000 });
    if (from === a) {
      const image = await from.locator('img').getAttribute('src');
      await to.locator('input[type=file]').setInputFiles({
        name: 'qr.png',
        mimeType: 'image/png',
        buffer: Buffer.from(image.split(',')[1], 'base64'),
      });
      await expect(to.getByPlaceholder(/Paste/)).toHaveValue(await code.inputValue());
    } else await to.getByPlaceholder(/Paste/).fill(await code.inputValue());
    await button(to, 'Use pairing text').click();
  }
  for (const page of [a, b]) await expect(button(page, 'Codes match')).toBeEnabled({ timeout: 12000 });
  expect(await a.getByRole('status').textContent()).toEqual(await b.getByRole('status').textContent());
  await button(a, 'Codes match').click();
  await expect(button(a, 'Send text')).toBeDisabled();
  await button(b, 'Codes match').click();
  await button(a, 'Send text').click();
  await expect.poll(() => b.evaluate(() => window.received)).toBe('hello');
  await button(b, 'Send text').click();
  await expect.poll(() => a.evaluate(() => window.received?.length)).toBe('नमस्ते'.length * 3000);
  await button(b, 'Send voice clip').click();
  await expect.poll(() => a.evaluate(() => window.received)).toBe(1440044);
  await button(a, 'Disconnect').click();
  await expect(button(b, 'Send text')).toBeDisabled();
  console.log(
    'QR scan, mutual confirmation, bilingual text, 45-second binary transfer and disconnect passed',
  );
} finally {
  await browser.close();
}
