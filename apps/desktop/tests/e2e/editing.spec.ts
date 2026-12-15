import { test, expect, chromium, _electron as electron } from '@playwright/test';
import { randomBytes } from 'node:crypto';
import { execFile } from 'node:child_process';
import path from 'node:path';
import { promisify } from 'node:util';
import type { InitData } from '../../../../packages/shared/contracts';
test('Windows selected text and guarded undo in an isolated editor', async () => {
  test.skip(process.env.GUPSHUP_WINDOWS_TESTS !== '1', 'Requires an interactive desktop');
  const marker = 'gupshup-fixture-' + randomBytes(8).toString('hex');
  const executablePath = process.env.GUPSHUP_PACKAGED_EXE;
  const app = await electron.launch({
    executablePath,
    args: executablePath ? [] : ['.'],
    env: { ...process.env, GUPSHUP_TEST_DATA: path.resolve('.local', marker) },
  });
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: false,
    args: ['--force-renderer-accessibility'],
  });
  try {
    const main = () => app.windows().find((w) => w.url().startsWith('file:') && !w.url().includes('#'));
    await expect.poll(() => !!main(), { timeout: 40000 }).toBe(true);
    const p = main()!;
    await p.locator('.onboarding,.app-shell').first().waitFor({ timeout: 40000 });
    const configure = async (undo: boolean) =>
      p.evaluate(async (undo) => {
        const api = window.gupshup;
        const s = (await api.request<InitData>('init')).settings;
        await api.request('settings.save', {
          ...s,
          onboarded: true,
          shortcut: 'Control+Alt+F1',
          openShortcut: 'Control+Alt+F2',
          pasteShortcut: 'Control+Alt+F3',
          chatShortcut: '',
          actionShortcut: '',
          pushShortcut: '',
          byteSpeak: false,
          bytePermission: 'ask',
          rewriteShortcut: undo ? '' : 'Control+Shift+F9',
          undoShortcut: undo ? 'Control+Shift+F9' : '',
        });
      }, undo);
    await configure(false);
    await p.reload();
    await p.locator('.app-shell').waitFor();
    await app.evaluate(({ dialog }) => {
      dialog.showMessageBox = async (...args: unknown[]) => ({
        response:
          (args.at(-1) as { message: string }).message === 'Read selected text for local editing?' ? 1 : 0,
        checkboxChecked: false,
      });
    });
    const tab = await browser.newPage();
    await tab.setContent('<title>' + marker + '</title><textarea>get account id</textarea>');
    const area = tab.locator('textarea');
    await area.selectText();
    const trigger = () =>
      promisify(execFile)(
        path.resolve('.venv/Scripts/python.exe'),
        ['scripts/test-focus.py', marker, 'shortcut'],
        { windowsHide: true },
      );
    await trigger();
    await expect(p.getByRole('textbox', { name: 'Source' })).toHaveValue('get account id', {
      timeout: 15000,
    });
    await p.getByRole('button', { name: 'camelCase', exact: true }).click();
    await p.getByRole('button', { name: 'Replace original selection' }).click();
    await expect(area).toHaveValue('getAccountId', { timeout: 12000 });
    await configure(true);
    await trigger();
    await expect(area).toHaveValue('get account id', { timeout: 10000 });
  } finally {
    await browser.close();
    await app.close();
  }
});
