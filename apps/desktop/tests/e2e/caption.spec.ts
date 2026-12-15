import { test, expect, _electron as electron } from '@playwright/test';
import path from 'node:path';
import type { InitData } from '../../../../packages/shared/contracts';

test('Byte captions follow the companion, preserve focus, and dismiss', async () => {
  const executablePath = process.env.GUPSHUP_PACKAGED_EXE;
  const app = await electron.launch({
    executablePath,
    args: executablePath ? [] : ['.'],
    env: { ...process.env, GUPSHUP_TEST_DATA: path.resolve('.local', 'caption-' + Date.now()) },
  });
  try {
    const find = (hash: string) =>
      app.windows().find((w) => w.url().startsWith('file:') && new URL(w.url()).hash === hash);
    await expect.poll(() => !!find(''), { timeout: 40000 }).toBe(true);
    const page = find('')!;
    await page.locator('.onboarding,.app-shell').first().waitFor({ timeout: 45000 });
    const neural = await page.evaluate(async () => {
      const api = window.gupshup;
      const s = (await api.request<InitData>('init')).settings;
      const voice = (await api.request<string[]>('assistant.voices')).find((v) => v.includes('Heart'));
      await api.request('settings.save', {
        ...s,
        byteSpeak: true,
        byteVoice: voice || '',
        byteLanguage: 'en',
        onboarded: true,
        chatShortcut: '',
        actionShortcut: '',
        shortcut: 'Control+Shift+F10',
        openShortcut: 'Control+Shift+F11',
        pasteShortcut: 'Control+Shift+F12',
        pushShortcut: '',
      });
      await api.request('byte.set', { visible: true, size: 128 });
      return !!voice && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    });
    await expect.poll(() => !!find('#byte')).toBe(true);
    const byte = find('#byte')!;
    await byte.locator('.byte-control').waitFor();
    await app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()
        .find((w) => !w.webContents.getURL().includes('#'))!
        .hide(),
    );
    const ask = () =>
      page.evaluate(() => window.gupshup.request('assistant.ask', { mode: 'chat', text: 'Hello Byte' }));
    const speak = async () => {
      const start = Date.now();
      await ask();
      if (neural) {
        await expect(byte.locator('.byte-control')).toHaveAttribute('data-sync', 'true', { timeout: 35000 });
        console.log('Kokoro playback start (ms)', Date.now() - start);
      }
    };
    await speak();
    await expect.poll(() => !!find('#caption')).toBe(true);
    const bubble = find('#caption')!;
    await expect(bubble.locator('.byte-caption')).toHaveAttribute('data-left', 'true');
    await expect(bubble.locator('p')).toContainText('Hi!');
    expect(
      await bubble.evaluate(() =>
        window.gupshup.request('init').then(
          () => true,
          () => false,
        ),
      ),
    ).toBe(false);
    await byte.evaluate(() => window.gupshup.request('byte.move', { dx: -10000, dy: -10000 }));
    await expect(bubble.locator('.byte-caption')).toHaveAttribute('data-left', 'false');
    await expect(bubble.locator('p')).toContainText('help with?', { timeout: 30000 });
    expect(
      await app.evaluate(({ BrowserWindow }) =>
        BrowserWindow.getAllWindows()
          .find((w) => !w.webContents.getURL().includes('#'))!
          .isVisible(),
      ),
    ).toBe(false);
    await bubble.screenshot({ path: 'test-results/byte-caption.png', omitBackground: true });
    await expect.poll(() => bubble.isClosed(), { timeout: 12000 }).toBe(true);
    await speak();
    await expect.poll(() => !!find('#caption')).toBe(true);
    await page.evaluate(() => window.gupshup.request('assistant.stop'));
    await expect.poll(() => !!find('#caption')).toBe(false);
  } finally {
    await app.close();
  }
});
