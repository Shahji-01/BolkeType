import { chromium, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
const browser = await chromium.launch({ channel: 'chrome' });
try {
  const page = await browser.newPage({
    viewport: { width: 820, height: 690 },
    reducedMotion: 'no-preference',
  });
  page.on('pageerror', (error) => console.log(error.message));
  await page.goto(pathToFileURL('release/Meet-Byte.html').href);
  const frame = page.frameLocator('iframe');
  const art = frame.locator('.byte-art');
  await expect(frame.locator('img')).toHaveJSProperty('complete', true);
  expect(await frame.locator('img').evaluate((el) => el.naturalWidth)).toBeGreaterThan(100);
  await page.waitForFunction(
    () => typeof document.querySelector('iframe').contentWindow.gupshup === 'object',
  );
  await page.waitForTimeout(200);
  await page.mouse.move(490, 310);
  await frame.locator('[data-reaction=wink]').waitFor({ timeout: 3500 });
  await page.mouse.click(490, 310);
  await expect(art).toHaveAttribute('data-reaction', 'heart');
  await page.waitForTimeout(150);
  await page.screenshot({ path: 'docs/previews/byte-heart.png' });
  await page.mouse.down();
  await page.mouse.move(380, 350);
  await expect(art).toHaveAttribute('data-reaction', 'carried');
  await page.mouse.up();
  await expect(art).toHaveAttribute('data-reaction', 'landed');
  await page.waitForTimeout(800);
  await page.mouse.down();
  await expect(art).toHaveAttribute('data-mood', 'listening');
  await page.mouse.up();
  await expect(art).toHaveAttribute('data-mood', 'done');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.mouse.move(350, 355);
  await expect(frame.locator('.byte-rig')).toHaveCSS('transform', 'none');
  await expect(frame.locator('.eyes')).toHaveCSS('animation-name', 'none');
  console.log('Byte preview passed');
} finally {
  await browser.close();
}
