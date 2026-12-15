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
const programs = path.join(process.env.LOCALAPPDATA ?? '', 'Programs');
const audio = path.resolve('.local/fixture.wav');

for (const editor of ['Chrome', 'VS Code', 'Cursor', 'Kiro', 'Word'])
  test('Windows global shortcut and insertion in ' + editor, async () => {
    test.skip(process.env.GUPSHUP_WINDOWS_TESTS !== '1', 'Opt in to interactive Windows focus tests.');
    const code = path.join(
      programs,
      editor === 'Cursor'
        ? 'cursor/Cursor.exe'
        : editor === 'Kiro'
          ? 'Kiro/Kiro.exe'
          : 'Microsoft VS Code/Code.exe',
    );
    if (editor === 'Cursor' || editor === 'Kiro')
      test.skip(
        !(await fs.access(code).then(
          () => true,
          () => false,
        )),
        editor + ' is not installed.',
      );
    const holdMode = editor === 'Chrome' || process.env.GUPSHUP_TEST_HOLD === '1';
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
    const profile = path.resolve('.local', marker, 'desktop');
    await fs.mkdir(profile, { recursive: true });
    await fs.symlink(path.join(directory, 'models'), path.join(profile, 'models'), 'junction');
    const app = await electron.launch({
      executablePath,
      args,
      env: { ...process.env, GUPSHUP_TEST_DATA: profile },
    });
    let browser: Browser | undefined;
    let word: Promise<string> | undefined;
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
      expect(settings.insertion).toBe('auto');
      await page.evaluate(
        ({ s, hold, direct }) =>
          window.gupshup.request('settings.save', {
            ...s,
            onboarded: true,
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
            restoreClipboard: true,
            studio: {
              ...s.studio,
              directApps: direct ? 'chrome.exe,Code.exe,Cursor.exe' : '',
              fast: true,
              warm: true,
            },
            notifications: false,
          }),
        { s: settings, hold: holdMode, direct: process.env.GUPSHUP_DIRECT_TEST === '1' },
      );
      await page.reload();
      await expect
        .poll(async () => (await init()).health.model.loaded, { timeout: 30000 })
        .toBe(settings.localModel);
      await expect(page.getByRole('combobox', { name: 'After transcription' })).toHaveValue('auto');
      await page.bringToFront();
      await expect.poll(() => page.evaluate(() => document.hasFocus())).toBe(true);
      await app.evaluate(async ({ clipboard }) => {
        (globalThis as unknown as { previous: string }).previous = await clipboard.readText();
      });
      const temp = path.resolve('.local', marker);
      const file = path.join(temp, marker + '.txt');
      let read: () => Promise<string>;
      await app.evaluate(({ BrowserWindow }) => BrowserWindow.getFocusedWindow()?.minimize());
      if (editor === 'Chrome') {
        browser = await chromium.launch({ channel: 'chrome', headless: false });
        const tab = await browser.newPage();
        await tab.setContent('<title>' + marker + '</title><textarea autofocus></textarea>');
        await tab.bringToFront();
        await tab.locator('textarea').click();
        await expect.poll(() => tab.evaluate(() => document.hasFocus())).toBe(true);
        read = () => tab.locator('textarea').inputValue();
      } else if (editor === 'Word') {
        word = promisify(execFile)(
          'powershell.exe',
          ['-NoProfile', '-NonInteractive', '-File', path.resolve('scripts/word-fixture.ps1'), marker],
          { windowsHide: true },
        ).then(
          () => 'closed',
          (e: Error) => e.message,
        );
        await Promise.race([
          focus('focus'),
          word.then((status) => {
            throw Error(status);
          }),
        ]);
        read = () => fs.readFile(path.join(temp, 'word-result.txt'), 'utf8').catch(() => '');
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
        await expect(async () => {
          await focus('focus');
        }).toPass({ timeout: 12000 });
        // VS Code can replace the startup window after its first paint.
        await page.waitForTimeout(3500);
        read = () => fs.readFile(file, 'utf8');
      }
      // The minimized dashboard deliberately skips meter renders. Verify the
      // visible recording overlay instead, before checking the editor contents.
      const meter = app.windows().find((w) => w.url().endsWith('#overlay'))!.locator('.meter-row');
      if (holdMode) {
        await expect(async () => {
          await focus('focus');
        }).toPass({ timeout: 7000 });
        const hold = focus('hold');
        await Promise.all([
          hold,
          expect.poll(async () => (await init()).snapshot.hold, { timeout: 7000 }).toBe('shortcut'),
          expect(meter).toContainText('0:06', { timeout: 14000 }),
        ]);
      } else {
        await focus('shortcut');
        await expect.poll(async () => (await init()).snapshot.state, { timeout: 7000 }).toBe('RECORDING');
        await expect(meter).toContainText('0:08', { timeout: 16000 });
        await focus('shortcut');
      }
      await expect.poll(async () => (await init()).snapshot.state, { timeout: 50000 }).toBe('COMPLETED');
      const result = await init();
      if (result.snapshot.warning)
        console.log(
          'During insertion',
          await app.evaluate(({ BrowserWindow }) =>
            BrowserWindow.getAllWindows()
              .filter((w) => w.isFocused())
              .map((w) => (w.webContents.getURL().includes('#overlay') ? 'overlay' : 'main')),
          ),
        );
      expect(result.snapshot.warning).toBe('');
      expect(result.snapshot.text).toMatch(/local dictation test/i);
      await expect.poll(read, { timeout: 5000 }).toBe(result.snapshot.text);
      await expect
        .poll(() =>
          app.evaluate(
            async ({ clipboard }) =>
              (await clipboard.readText()) === (globalThis as unknown as { previous: string }).previous,
          ),
        )
        .toBe(true);
      console.log(editor, await page.evaluate(() => window.gupshup.request('studio.hardware')));
      if (browser) {
        const tab = browser.contexts()[0].pages()[0];
        for (const [name, html] of [
          ['email', '<div contenteditable="true" role="textbox" aria-multiline="true"></div>'],
          ['chat', '<div contenteditable="true" role="textbox"><p><br></p></div>'],
          ['plain', '<div contenteditable="plaintext-only" role="textbox"></div>'],
          ['message', '<input role="textbox">'],
          [
            'Gmail-style compose',
            '<div role="textbox" aria-label="Message Body" contenteditable="true"><div><br></div></div>',
          ],
          [
            'WhatsApp-style composer',
            '<div role="textbox" contenteditable="true" data-lexical-editor="true"><p><br></p></div>',
          ],
          [
            'Notion-style block',
            '<main><div contenteditable="true" role="textbox" data-block-id="test"><span><br></span></div></main>',
          ],
        ]) {
          await tab.setContent('<title>' + marker + '</title>' + html);
          const field = tab.getByRole('textbox');
          await field.click();
          await expect(field).toBeFocused();
          await focus('focus');
          const text = 'नमस्ते Rishabh, useEffect 🚀';
          expect(await page.evaluate((text) => window.gupshup.request('text.insert', { text }), text)).toBe(
            '',
          );
          await expect
            .poll(() =>
              field.evaluate((el) => (el instanceof HTMLInputElement ? el.value : el.textContent?.trim())),
            )
            .toBe(text);
          console.log('Local ' + name + ' field passed');
        }
      }
    } finally {
      if (word) {
        await fs.writeFile(path.resolve('.local', marker, 'done'), '');
        await Promise.race([word, new Promise((resolve) => setTimeout(resolve, 2000))]);
      }
      if (browser) await browser.close();
      if (launched) await focus('close').catch(() => undefined);
      await app.close();
    }
  });
