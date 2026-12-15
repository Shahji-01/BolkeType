import { test, expect, _electron as electron } from '@playwright/test';
import path from 'node:path';
import type { InitData } from '../../../../packages/shared/contracts';

test('record keys in setup and settings without firing global actions', async () => {
  const executablePath = process.env.GUPSHUP_PACKAGED_EXE;
  const app = await electron.launch({
    executablePath,
    args: executablePath ? [] : ['.'],
    env: { ...process.env, GUPSHUP_TEST_DATA: path.resolve('.local', 'shortcuts-' + Date.now()) },
  });
  try {
    const main = () =>
      app.windows().find((p) => p.url().startsWith('file:') && !p.url().endsWith('#overlay'));
    await expect.poll(() => !!main(), { timeout: 40000 }).toBe(true);
    const page = main()!;
    const button = (name: string) => page.getByRole('button', { name, exact: true });
    const registered = () =>
      app.evaluate(({ globalShortcut }) => globalShortcut.isRegistered('Control+Shift+F8'));
    const read = () => page.evaluate(() => window.gupshup.request<InitData>('init'));
    const primary = 'Main dictation shortcut',
      extra = 'Extra push-to-talk shortcut (optional)';
    const capture = async (label: string, key: string) => {
      await button(label).click();
      await expect(button(label)).toHaveAttribute('aria-pressed', 'true');
      await page.keyboard.press('Control+Shift+' + key);
      await expect(button(label)).toHaveAttribute('aria-pressed', 'false');
      await expect(button(label).locator('kbd')).toHaveText(['Ctrl', 'Shift', key]);
    };
    await button('Onboarding: Shortcut').click({ timeout: 40000 });
    const win = await app.browserWindow(page);
    await win.evaluate((w) => w.focus());
    await expect.poll(() => win.evaluate((w) => w.isFocused())).toBe(true);
    await expect(page.locator('.shortcut-picker')).toHaveCount(2);
    await capture(primary, 'F8');
    await capture(extra, 'F9');
    await button('Set up later').click();
    await expect.poll(registered).toBe(true);
    await button('Settings').click();
    await button('Shortcuts & insertion').click();
    await expect(page.locator('.shortcut-picker')).toHaveCount(10);
    await button(primary).click();
    await expect.poll(registered).toBe(false);
    await page.keyboard.press('a');
    await expect(page.locator('.shortcut-error')).toContainText('Hold Ctrl');
    await page.keyboard.press('Control+Shift+F9');
    await expect(page.locator('.shortcut-error')).toContainText('Already assigned');
    await page.keyboard.press('Escape');
    await expect.poll(registered).toBe(true);
    await expect(button(primary)).toContainText('F8');
    await button(primary).click();
    await page.keyboard.press('Tab');
    await expect.poll(registered).toBe(true);
    await capture(primary, 'Space');
    await capture(primary, 'F8');
    await button('Clear extra push-to-talk shortcut').click();
    await expect(button(extra)).toContainText('Set shortcut');
    await capture(extra, 'F9');
    await capture('Toggle hands-free', 'F2');
    await capture('Byte Chat', 'F6');
    await capture('Byte Actions', 'F7');
    await capture('Open main window', 'F10');
    await capture('Paste last result', 'F11');
    await capture('Magic Rewrite', 'F4');
    await capture('Undo recent insertion', 'F5');
    await capture('Command palette', 'F3');
    await page.screenshot({ path: 'test-results/shortcut-controls.png' });
    await button('Save settings').click();
    await expect.poll(async () => (await read()).settings.pasteShortcut).toBe('Control+Shift+F11');
    await page.reload();
    await expect(page.locator('.app-shell')).toBeVisible();
    const data = await read();
    expect(data.snapshot.state).toBe('IDLE');
    expect(data.settings).toMatchObject({
      shortcut: 'Control+Shift+F8',
      pushShortcut: 'Control+Shift+F9',
      openShortcut: 'Control+Shift+F10',
      pasteShortcut: 'Control+Shift+F11',
      handsFreeShortcut: 'Control+Shift+F2',
      chatShortcut: 'Control+Shift+F6',
      actionShortcut: 'Control+Shift+F7',
      rewriteShortcut: 'Control+Shift+F4',
      undoShortcut: 'Control+Shift+F5',
      centerShortcut: 'Control+Shift+F3',
    });
  } finally {
    await app.close();
  }
});
