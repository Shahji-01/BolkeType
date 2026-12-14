import { test, expect, chromium, _electron as electron, type Browser } from '@playwright/test';
import { randomBytes } from 'node:crypto';
import { execFile, spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import type { InitData } from '../../../../packages/shared/contracts';

const executablePath = process.env.GUPSHUP_PACKAGED_EXE;
const directory = path.resolve('.local/model-validation');
const python = path.resolve('.venv/Scripts/python.exe');
const code = path.join(process.env.LOCALAPPDATA ?? '', 'Programs/Microsoft VS Code/Code.exe');
const audio = path.resolve('.local/fixture.wav');

for (const editor of ['Chrome', 'VS Code'])
  test('Windows global shortcut and insertion in ' + editor, async () => {
    test.skip(process.env.GUPSHUP_WINDOWS_TESTS !== '1', 'Opt in to interactive Windows focus tests.');
    const marker = 'gupshup-fixture-' + randomBytes(8).toString('hex');
    const focus = (action: string) =>
      promisify(execFile)(python, ['scripts/test-focus.py', marker, action], {
        windowsHide: true,
        timeout: 20000,
      });
    const args = [
      ...(executablePath ? [] : ['.']),
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
      '--use-file-for-fake-audio-capture=' + audio,
    ];
    const app = await electron.launch({
      executablePath,
      args,
      env: { ...process.env, GUPSHUP_TEST_DATA: directory },
    });
    let browser: Browser | undefined;
    let launched = false;
    try {
      await expect
        .poll(() => app.windows().some((p) => p.url().startsWith('file:') && !p.url().endsWith('#overlay')))
        .toBe(true);
      const page = app.windows().find((p) => p.url().startsWith('file:') && !p.url().endsWith('#overlay'))!;
      await expect(page.locator('.onboarding, .app-shell')).toBeVisible({
        timeout: 40000,
      });
      const init = () => page.evaluate(() => window.gupshup.request<InitData>('init'));
      const settings = (await init()).settings;
      await page.evaluate(
        ({ s, hold }) =>
          window.gupshup.request('settings.save', {
            ...s,
            shortcutMode: hold ? 'hold' : 'toggle',
            shortcut: hold ? 'Control+Shift+F8' : 'Control+Shift+F9',
            pushShortcut: '',
            soundEffects: true,
            openShortcut: 'Control+Shift+F10',
            pasteShortcut: 'Control+Shift+F11',
            mode: 'developer',
            localOnly: true,
            enhancementProvider: 'none',
            speechProvider: 'local',
            device: 'auto',
            insertion: 'auto',
            restoreClipboard: true,
            notifications: false,
          }),
        { s: settings, hold: editor === 'Chrome' },
      );
      await app.evaluate(async ({ clipboard }) => {
        (globalThis as unknown as { previous: string }).previous = await clipboard.readText();
      });
      const temp = path.resolve('.local', marker);
      const file = path.join(temp, marker + '.txt');
      let read: () => Promise<string>;
      if (editor === 'Chrome') {
        browser = await chromium.launch({ channel: 'chrome', headless: false });
        const tab = await browser.newPage();
        await tab.setContent('<title>' + marker + '</title><textarea autofocus></textarea>');
        await tab.locator('textarea').click();
        read = () => tab.locator('textarea').inputValue();
      } else {
        await fs.access(code);
        await fs.mkdir(path.join(temp, 'profile/User'), { recursive: true });
        await fs.writeFile(
          path.join(temp, 'profile/User/settings.json'),
          JSON.stringify({
            'files.autoSave': 'afterDelay',
            'files.autoSaveDelay': 200,
            'telemetry.telemetryLevel': 'off',
            'update.mode': 'none',
            'workbench.startupEditor': 'none',
            'workbench.tips.enabled': false,
            'window.title': marker,
          }),
        );
        await fs.writeFile(file, '');
        spawn(
          code,
          [
            '--user-data-dir',
            path.join(temp, 'profile'),
            '--extensions-dir',
            path.join(temp, 'ext'),
            '--disable-extensions',
            '--new-window',
            '--skip-welcome',
            '--skip-release-notes',
            file,
          ],
          { stdio: 'ignore' },
        );
        launched = true;
        await focus('focus');
        read = () => fs.readFile(file, 'utf8');
      }
      if (editor === 'Chrome') {
        const hold = focus('hold');
        await Promise.all([
          hold,
          expect.poll(async () => (await init()).snapshot.hold, { timeout: 7000 }).toBe('shortcut'),
          expect(page.locator('.result')).toContainText('0:06', { timeout: 14000 }),
        ]);
      } else {
        await focus('shortcut');
        await expect.poll(async () => (await init()).snapshot.state, { timeout: 7000 }).toBe('RECORDING');
        await expect(page.locator('.result')).toContainText('0:08', { timeout: 16000 });
        await focus('shortcut');
      }
      await expect.poll(async () => (await init()).snapshot.state, { timeout: 50000 }).toBe('COMPLETED');
      const result = await init();
      expect(result.snapshot.warning).toBe('');
      expect(result.snapshot.text).toMatch(/local dictation test/i);
      await expect.poll(read, { timeout: 5000 }).toBe(result.snapshot.text);
      expect(
        await app.evaluate(
          async ({ clipboard }) =>
            (await clipboard.readText()) === (globalThis as unknown as { previous: string }).previous,
        ),
      ).toBe(true);
    } finally {
      if (browser) await browser.close();
      if (launched) await focus('close').catch(() => undefined);
      await app.close();
    }
  });
