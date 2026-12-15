import { test, expect, _electron as electron } from '@playwright/test';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { InitData, Settings } from '../../../../packages/shared/contracts';
const executablePath = process.env.GUPSHUP_PACKAGED_EXE;
test('Byte desktop gestures, isolation and local dictation', async () => {
  const directory = path.resolve('.local/model-validation');
  test.skip(
    !(await fs.access(path.join(directory, 'models/small/.complete')).then(
      () => true,
      () => false,
    )),
    'Run scripts/model-smoke.py first to explicitly download Small.',
  );
  const args = [
    ...(executablePath ? [] : ['.']),
    '--use-fake-ui-for-media-stream',
    '--use-fake-device-for-media-stream',
    `--use-file-for-fake-audio-capture=${path.resolve('.local/fixture.wav')}`,
  ];
  const app = await electron.launch({
    executablePath,
    args,
    env: { ...process.env, GUPSHUP_TEST_DATA: directory },
    timeout: 60000,
  });
  await expect
    .poll(() => app.windows().some((p) => p.url().startsWith('file:') && !p.url().includes('#')), {
      timeout: 60000,
    })
    .toBe(true);
  const page = app.windows().find((p) => p.url().startsWith('file:') && !p.url().includes('#'))!;
  page.on('pageerror', (error) => console.error('Renderer error:', error.message));
  try {
    await expect(page.locator('.onboarding, .app-shell')).toBeVisible({
      timeout: 60000,
    });
    await page.evaluate(async () => {
      const data = await window.gupshup.request<InitData>('init');
      await window.gupshup.request('settings.save', {
        ...data.settings,
        localModel: 'small',
        notifications: false,
        onboarded: true,
        insertion: 'preview',
        localOnly: true,
        speechProvider: 'local',
        device: 'auto',
        shortcut: 'Control+Shift+F9',
        openShortcut: 'Control+Shift+F10',
        pasteShortcut: 'Control+Shift+F11',
        theme: 'dark',
      } satisfies Settings);
    });
    await page.reload();
    await page.getByRole('button', { name: 'Settings', exact: true }).click();
    await page.evaluate(() => window.gupshup.request('byte.set', { visible: false, size: 128 }));
    await page.getByText('Show Byte', { exact: true }).click();
    const findByte = () => app.windows().find((w) => w.url().endsWith('#byte'));
    await expect.poll(() => !!findByte()).toBe(true);
    const byte = findByte()!;
    await expect(byte.locator('.byte-art.idle')).toBeVisible();
    expect(
      await byte.evaluate(() =>
        window.gupshup.request('init').then(
          () => false,
          () => true,
        ),
      ),
    ).toBe(true);
    await page.getByLabel('Byte size').selectOption('176');
    const bounds = () =>
      app.evaluate(({ BrowserWindow }) =>
        BrowserWindow.getAllWindows()
          .find((w) => w.webContents.getURL().endsWith('#byte'))!
          .getBounds(),
      );
    await expect.poll(async () => (await bounds()).width).toBe(176);
    const before = await bounds();
    await byte.screenshot({ path: 'test-results/byte.png', omitBackground: true });
    const face = byte.locator('.byte-art');
    const reaction = (name: string) => expect(face).toHaveAttribute('data-reaction', name);
    await byte.emulateMedia({ reducedMotion: 'no-preference' });
    await byte.mouse.move(140, 55);
    await reaction('curious');
    const gaze = () =>
      byte
        .locator('.byte-control')
        .evaluate((el) => parseFloat(getComputedStyle(el).getPropertyValue('--look-x')));
    await expect.poll(gaze).toBeGreaterThan(0.5);
    await byte.mouse.move(36, 95);
    await expect.poll(gaze).toBeLessThan(-0.5);
    await byte.locator('[data-reaction="wink"]').waitFor({ timeout: 3500 });
    await byte.mouse.click(90, 90);
    await reaction('heart');
    await expect(face).toHaveClass(/idle/);
    await byte.waitForTimeout(550);
    await byte.mouse.move(90, 90);
    await byte.mouse.down();
    await byte.mouse.move(72, 74);
    await reaction('carried');
    await byte.waitForTimeout(420);
    await expect(face).toHaveClass(/idle/);
    await byte.mouse.up();
    await reaction('landed');
    await byte.emulateMedia({ reducedMotion: 'reduce' });
    await byte.mouse.move(134, 86);
    await expect
      .poll(() =>
        byte.locator('.byte-rig').evaluate((el) => {
          const transform = getComputedStyle(el).transform;
          return transform === 'none' || new DOMMatrix(transform).isIdentity;
        }),
      )
      .toBe(true);
    await byte.emulateMedia({ reducedMotion: 'no-preference' });
    await expect.poll(async () => (await bounds()).x).not.toBe(before.x);
    await page.evaluate(() => window.gupshup.request('window.hide'));
    await byte.locator('.byte-control').dblclick();
    await expect.poll(() => page.evaluate(() => document.visibilityState)).toBe('visible');
    await byte.waitForTimeout(550);
    await page.evaluate(() => window.gupshup.request('window.hide'));
    await byte.mouse.down();
    await expect(byte.locator('.byte-art.listening')).toBeVisible();
    const snapshot = () =>
      page.evaluate(async () => (await window.gupshup.request<InitData>('init')).snapshot);
    expect((await snapshot()).hold).toBe('byte');
    await expect(byte.locator('.companion-meter time')).toContainText('0:08', { timeout: 16000 });
    await byte.mouse.up();
    await expect(byte.locator('.byte-art.done')).toBeVisible({ timeout: 60000 });
    expect((await snapshot()).state).toBe('COMPLETED');
    await expect(byte.locator('.byte-badge')).toHaveText('Review');
    expect(
      await app.evaluate(({ BrowserWindow }) =>
        BrowserWindow.getAllWindows()
          .find((w) => w.webContents.getURL().endsWith('#overlay'))!
          .isVisible(),
      ),
    ).toBe(false);
    await page.evaluate(() => window.gupshup.request('byte.set', { visible: false, size: 128 }));
    await expect.poll(() => !!findByte()).toBe(false);
  } finally {
    await page
      .evaluate(() => window.gupshup.request('byte.set', { visible: false, size: 128 }))
      .catch(() => {});
    await app.close();
  }
});
