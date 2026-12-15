import { test, expect, _electron as electron } from '@playwright/test';
import path from 'node:path';
import fs from 'node:fs';
import type { InitData } from '../../../../packages/shared/contracts';
test('background hands-free stays active in tray and ends by voice', async () => {
  const model = path.resolve('.local/model-validation/models'),
    clip = path.resolve('.local/end22.wav');
  test.skip(
    !fs.existsSync(clip) || !fs.existsSync(path.join(model, 'small/.complete')),
    'Needs synthetic end command and Whisper Small',
  );
  const folder = fs.mkdtempSync(path.resolve('.local/background-'));
  fs.symlinkSync(model, path.join(folder, 'models'), 'junction');
  const executablePath = process.env.GUPSHUP_PACKAGED_EXE;
  const app = await electron.launch({
    executablePath,
    args: [
      ...(executablePath ? [] : ['.']),
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
      '--use-file-for-fake-audio-capture=' + clip,
    ],
    env: { ...process.env, GUPSHUP_TEST_DATA: folder },
  });
  try {
    const main = () => app.windows().find((w) => w.url().startsWith('file:') && !w.url().includes('#'));
    await expect.poll(() => !!main(), { timeout: 35000 }).toBe(true);
    const page = main()!;
    const win = await app.browserWindow(page);
    const button = (name: string) => page.getByRole('button', { name, exact: true });
    await button('Set up later').click({ timeout: 35000 });
    await page.evaluate(async () => {
      const api = window.gupshup;
      const { settings } = await api.request<InitData>('init');
      if (settings.backgroundConversation) throw Error('Background must be off by default');
      await api.request('settings.save', {
        ...settings,
        localOnly: true,
        localModel: 'small',
        speechProvider: 'local',
        byteOllamaModel: 'byte-gemma:latest',
        byteSpeak: false,
        byteWake: false,
        byteInput: 'en',
        handsFreeShortcut: 'Control+Alt+F8',
      });
    });
    await page.reload();
    await button('Byte').click();
    await win.evaluate((w) => w.focus());
    await button('Start hands-free chat').click();
    await expect(button('Stop conversation')).toBeVisible();
    await win.evaluate((w) => w.hide());
    await expect(button('Start hands-free chat')).toBeVisible();
    await win.evaluate((w) => w.show());
    await button('Settings').click();
    await page.locator('.tabs').getByText('Byte', { exact: true }).click();
    await page.getByLabel('Keep talking while using other apps').check();
    await button('Save settings').click();
    await expect(page.getByText('Settings saved', { exact: true })).toBeVisible();
    await expect
      .poll(() => app.evaluate(({ globalShortcut }) => globalShortcut.isRegistered('Control+Alt+F8')))
      .toBe(true);
    await page.locator('nav').getByText('Byte', { exact: true }).click();
    await win.evaluate((w) => w.hide());
    const toggle = () => page.evaluate(() => window.gupshup.request<number>('assistant.toggleConversation'));
    const old = await toggle();
    expect(old).toBeGreaterThan(0);
    expect(await toggle()).toBe(0);
    const session = await toggle();
    expect(session).toBeGreaterThan(old);
    await page.evaluate((id) => window.gupshup.request('assistant.endConversation', { session: id }), old);
    await expect(button('Stop conversation')).toBeVisible();
    await expect(page.getByText('Hands-free · Background on')).toBeVisible();
    await expect(page.getByText('Byte is thinking…', { exact: true }).first()).toBeVisible({
      timeout: 15000,
    });
    await expect(button('Start hands-free chat')).toBeVisible({ timeout: 40000 });
    await expect(page.locator('article')).toHaveCount(0);
    expect(await win.evaluate((w) => w.isVisible())).toBe(false);
    await expect(page.locator('.toast')).toHaveCount(0);
  } finally {
    await app.close();
  }
});
