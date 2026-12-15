import { test, expect, _electron as electron } from '@playwright/test';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { InitData, Settings, Snapshot } from '../../../../packages/shared/contracts';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const executablePath = process.env.GUPSHUP_PACKAGED_EXE;

test('real desktop onboarding, persistence, IPC isolation and shutdown', async () => {
  const directory = path.resolve('.local', `e2e-${Date.now()}`);
  await fs.mkdir(directory, { recursive: true });
  const app = await electron.launch({
    executablePath,
    args: executablePath ? [] : ['.'],
    env: { ...process.env, GUPSHUP_TEST_DATA: directory },
    timeout: 60000,
  });
  await expect
    .poll(() => app.windows().some((p) => p.url().startsWith('file:') && !p.url().endsWith('#overlay')), {
      timeout: 60000,
    })
    .toBe(true);
  const page = app.windows().find((p) => p.url().startsWith('file:') && !p.url().endsWith('#overlay'))!;
  page.on('pageerror', (error) => console.error('Renderer error:', error.message));
  try {
    await expect(page.locator('.onboarding, .app-shell')).toBeVisible({
      timeout: 60000,
    });
    await expect(page).toHaveTitle('BolKe Type');
    expect(await app.evaluate(({ app }) => app.getName())).toBe('BolKe Type');
    expect(await page.evaluate(() => typeof (window as unknown as { require?: unknown }).require)).toBe(
      'undefined',
    );
    await page.screenshot({ path: 'test-results/welcome.png' });
    await page.getByRole('button', { name: 'Set up later', exact: true }).click();
    await expect(page.locator('.onboarding')).toHaveCount(0);
    await page.keyboard.press('Control+k');
    await expect(page.getByLabel('Find a page')).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(page.locator('.palette button:focus')).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(page.locator('.palette')).toHaveCount(0);
    await page.getByRole('button', { name: 'Vocabulary', exact: true }).click();
    await page.getByLabel('Spoken or recognized term').fill('use effect');
    await page.getByLabel('Preferred spelling').fill('useEffect');
    await page.getByRole('button', { name: 'Add to vocabulary' }).click();
    await expect(page.locator('.word-row')).toContainText('useEffect');
    await page.getByRole('button', { name: 'Settings', exact: true }).click();
    await page.getByRole('combobox', { name: 'Theme', exact: true }).selectOption('light');
    await page.getByRole('switch', { name: 'Dictation sounds' }).click();
    const search = page.getByRole('textbox', { name: 'Find a setting' });
    await search.fill('diagnostics');
    await search.press('Enter');
    await expect(page.locator('h1')).toHaveText('Diagnostics');
    await search.fill('paste');
    await search.press('Enter');
    await expect(page.getByText('Unsaved changes')).toBeVisible();
    const mode = page.getByLabel('Main shortcut behavior', { exact: true });
    await expect(mode).toHaveValue('hold');
    await mode.selectOption('toggle');
    await page.getByRole('button', { name: 'Save settings', exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await page.getByRole('button', { name: 'Home', exact: true }).click();
    const dismiss = page.getByRole('button', { name: 'Dismiss notification' });
    if (await dismiss.isVisible()) await dismiss.click();
    await page.screenshot({ path: 'test-results/home-light.png', fullPage: true });
    await expect(page.getByRole('button', { name: 'Download model' })).toBeVisible();
    await app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()
        .find((w) => !w.webContents.getURL().endsWith('#overlay'))
        ?.setSize(900, 650),
    );
    for (const name of [
      'Home',
      'Byte',
      'Studio',
      'History',
      'Vocabulary',
      'AI Modes',
      'Providers',
      'Settings',
      'Support & feedback',
      'Diagnostics',
    ]) {
      const link = page
        .getByRole('navigation', { name: 'Main navigation' })
        .getByRole('button', { name, exact: true });
      await link.click();
      await expect(link).toHaveAttribute('aria-current', 'page');
      await expect(page.locator('nav [aria-current="page"]')).toHaveCount(1);
      await expect(
        page.getByRole('heading', { name: name === 'Home' ? 'Dictation' : name, exact: true }),
      ).toBeVisible();
      await expect
        .poll(() => page.locator('.workspace').evaluate((e) => e.scrollWidth - e.clientWidth))
        .toBe(0);
      await page.screenshot({ path: 'test-results/small-' + name + '.png' });
      if (name === 'Support & feedback') {
        await expect(page.getByRole('button', { name: /Buy Byte a coffee/ })).toContainText('₹71');
        await page.getByRole('button', { name: /Custom amount/ }).click();
        await page.locator('.support-gifts input').fill('456');
        await expect(page.getByRole('button', { name: /Custom amount/ })).toContainText('₹456');
        await page.locator('.support-box select').selectOption('Question');
        await page.locator('.support-box textarea').fill('How do I set up Byte?');
        await expect(page.locator('.support-box form button.support-action')).toBeEnabled();
      }
      if (name === 'Settings') {
        for (const category of ['Usage', 'Privacy', 'Speech', 'Shortcuts & insertion']) {
          await page.getByRole('button', { name: category, exact: true }).click();
          expect(await page.locator('.workspace').evaluate((e) => e.scrollWidth - e.clientWidth)).toBe(0);
        }
        await expect(page.getByRole('option', { name: 'Insert automatically' })).toHaveCount(1);
      }
    }
    const invalid = await page.evaluate(async () => {
      try {
        await window.gupshup.request('shell.execute', { command: 'anything' });
        return false;
      } catch {
        return true;
      }
    });
    expect(invalid).toBe(true);
    const init = await page.evaluate(() =>
      window.gupshup.request<{ settings: { onboarded: boolean }; keys: unknown }>('init'),
    );
    expect(init.settings.onboarded).toBe(true);
    expect(init.settings).toMatchObject({ soundEffects: false, shortcutMode: 'toggle' });
    expect(JSON.stringify(init.keys)).not.toContain('secret');
    await page.evaluate(() =>
      window.gupshup.request('provider.key', { provider: 'openai', key: 'non-secret-test-key-for-dpapi' }),
    );
    expect(
      (await fs.readFile(path.join(directory, 'credentials', 'key-openai.bin'))).includes(
        Buffer.from('non-secret-test-key-for-dpapi'),
      ),
    ).toBe(false);
    const secured = await page.evaluate(() => window.gupshup.request<InitData>('init'));
    expect(secured.keys.openai).toBe(true);
    expect(JSON.stringify(secured)).not.toContain('non-secret-test-key-for-dpapi');
    await page.evaluate(() => window.gupshup.request('provider.key', { provider: 'openai', key: '' }));
    await page.evaluate(() => window.gupshup.request('service.restart'));
    const persisted = await page.evaluate(() =>
      window.gupshup.request<{ vocabulary: { preferred: string }[] }>('init'),
    );
    expect(persisted.vocabulary[0].preferred).toBe('useEffect');
  } catch (error) {
    await page.screenshot({ path: 'test-results/failure.png', fullPage: true });
    console.error((await page.locator('body').innerText()).slice(0, 5000));
    throw error;
  } finally {
    await app.close();
  }
});

test('actual microphone capture pipeline using synthetic WAV, real Whisper, and cancellation', async () => {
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
    .poll(() => app.windows().some((p) => p.url().startsWith('file:') && !p.url().endsWith('#overlay')), {
      timeout: 60000,
    })
    .toBe(true);
  const page = app.windows().find((p) => p.url().startsWith('file:') && !p.url().endsWith('#overlay'))!;
  page.on('pageerror', (error) => console.error('Renderer error:', error.message));
  try {
    await expect(page.locator('.onboarding, .app-shell')).toBeVisible({
      timeout: 60000,
    });
    await page.evaluate(async () => {
      const data = await window.gupshup.request<InitData>('init');
      await window.gupshup.request('settings.save', {
        ...data.settings,
        onboarded: true,
        insertion: 'preview',
        historyEnabled: true,
        studio: { ...data.settings.studio, privateSession: false },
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
    await expect(page.getByRole('button', { name: 'Start dictating', exact: true })).toBeVisible();
    const delivery = page.getByRole('combobox', { name: 'After transcription' });
    await expect(delivery).toHaveValue('preview');
    await delivery.selectOption('auto');
    await expect(page.locator('.delivery')).toContainText('In a text field');
    await expect(page.locator('.delivery')).toContainText('F9');
    await page.reload();
    await expect(delivery).toHaveValue('auto');
    await delivery.selectOption('preview');
    await expect(delivery).toHaveValue('preview');
    await page.mouse.move(0, 0);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: 'test-results/desktop.png' });
    await page.getByRole('button', { name: 'Start dictating', exact: true }).click();
    await expect(page.locator('.result')).toContainText('0:09', { timeout: 25000 });
    await page.getByRole('button', { name: 'Finish dictation', exact: true }).click();
    await expect(page.getByLabel('Current transcript')).toContainText(/local dictation test/i, {
      timeout: 60000,
    });
    const result = await page.evaluate(() => window.gupshup.request<InitData>('init'));
    expect(result.snapshot.state).toBe('COMPLETED');
    expect(result.history[0].provider).toBe('local');
    console.log('Whisper Small inference device', result.health.model.device);
    expect(['cpu', 'cuda']).toContain(result.health.model.device);
    expect(result.history[0].original).toMatch(/local dictation test/i);
    await expect(page.locator('nav .count').filter({ hasText: /^\d+$/ })).toHaveText(
      String(result.history.length),
    );
    await page.screenshot({
      path: `test-results/${executablePath ? 'packaged' : 'source'}-dictation-dark.png`,
      fullPage: true,
    });
    await page.evaluate(() => window.gupshup.request('record.toggle'));
    await expect
      .poll(
        async () =>
          (await page.evaluate(() => window.gupshup.request<{ snapshot: Snapshot }>('init'))).snapshot.state,
      )
      .toBe('RECORDING');
    await page.evaluate(() => window.gupshup.request('record.cancel'));
    const cancelled = await page.evaluate(() => window.gupshup.request<InitData>('init'));
    expect(cancelled.snapshot.state).toBe('CANCELLED');
    expect(cancelled.history.length).toBe(result.history.length);
  } catch (error) {
    await page.screenshot({ path: 'test-results/audio-failure.png', fullPage: true });
    console.error((await page.locator('body').innerText()).slice(-4000));
    throw error;
  } finally {
    await app.close();
  }
});

test('Windows Unicode input, target validation, and closed-window fallback', async () => {
  const output = await promisify(execFile)(
    path.resolve('.venv/Scripts/python.exe'),
    ['scripts/native-smoke.py'],
    { windowsHide: true, timeout: 15000 },
  );
  const result = JSON.parse(output.stdout.trim());
  expect(result.matches).toBe(true);
  expect(result.dispatch).toBe(true);
  expect(result.controls_rejected).toBe(true);
  expect(result.wrong_pid_rejected).toBe(true);
  expect(result.closed_target_rejected).toBe(true);
});

test('explicit download, status and removal through the packaged engine', async () => {
  test.setTimeout(240000);
  test.skip(!executablePath || process.env.GUPSHUP_MODEL_TEST !== '1', 'Requires explicit network opt-in.');
  const folder = path.resolve('.local', 'download-' + Date.now());
  const app = await electron.launch({
    executablePath,
    args: [],
    env: { ...process.env, GUPSHUP_TEST_DATA: folder },
  });
  try {
    await expect
      .poll(() => app.windows().some((p) => p.url().startsWith('file:') && !p.url().endsWith('#overlay')))
      .toBe(true);
    const page = app.windows().find((p) => p.url().startsWith('file:') && !p.url().endsWith('#overlay'))!;
    await expect(page.locator('.onboarding, .app-shell')).toBeVisible({
      timeout: 40000,
    });
    await page.getByRole('button', { name: 'Onboarding: Local model' }).click();
    await page.getByRole('combobox', { name: 'Local model', exact: true }).selectOption('tiny');
    await page.getByRole('button', { name: 'Download model', exact: true }).click();
    await expect
      .poll(
        async () => {
          const health = await page.evaluate(() => window.gupshup.request<InitData['health']>('health'));
          return health.model.download.state;
        },
        { timeout: 180000 },
      )
      .toMatch(/complete|failed/);
    await expect(page.getByText('Downloaded', { exact: true })).toBeVisible({ timeout: 6000 });
    await page.getByRole('button', { name: 'Remove model' }).click();
    await page.getByRole('button', { name: 'Confirm removal' }).click();
    await expect(page.getByText('Not downloaded', { exact: true })).toBeVisible({ timeout: 8000 });
  } finally {
    await app.close();
  }
});
test('held button, silent recording, close failure popup and timeout', async () => {
  const directory = path.resolve('.local/model-validation');
  test.skip(
    !(await fs.access(path.join(directory, 'models/small/.complete')).then(
      () => true,
      () => false,
    )),
    'Needs Small model',
  );
  const silence = path.resolve('.local/ptt-silence.wav');
  const wav = await fs.readFile(path.resolve('.local/fixture.wav'));
  const offset = wav.indexOf('data');
  expect(offset).toBeGreaterThan(0);
  wav.fill(0, offset + 8);
  await fs.writeFile(silence, wav);
  const app = await electron.launch({
    executablePath,
    args: [
      ...(executablePath ? [] : ['.']),
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
      '--use-file-for-fake-audio-capture=' + silence,
    ],
    env: { ...process.env, GUPSHUP_TEST_DATA: directory },
  });
  try {
    await expect
      .poll(() => app.windows().filter((w) => w.url().startsWith('file:')).length, { timeout: 30000 })
      .toBe(2);
    const page = app.windows().find((w) => !w.url().endsWith('#overlay'))!;
    const overlay = app.windows().find((w) => w.url().endsWith('#overlay'))!;
    await expect(page.locator('.app-shell,.onboarding')).toBeVisible({ timeout: 40000 });
    await page.evaluate(async () => {
      const { settings } = await window.gupshup.request<InitData>('init');
      await window.gupshup.request('settings.save', {
        ...settings,
        onboarded: true,
        localOnly: true,
        speechProvider: 'local',
        insertion: 'preview',
        localModel: 'small',
        soundEffects: true,
        notifications: false,
      });
    });
    await page.reload();
    const button = page.getByRole('button', { name: 'Hold to talk' });
    const popup = () =>
      app.evaluate(({ BrowserWindow }) =>
        BrowserWindow.getAllWindows()
          .find((w) => w.webContents.getURL().endsWith('#overlay'))!
          .isVisible(),
      );
    const status = () => page.evaluate(async () => (await window.gupshup.request<InitData>('init')).snapshot);
    await expect(button).toBeEnabled({ timeout: 20000 });
    await page.bringToFront();
    await expect.poll(() => page.evaluate(() => document.hasFocus())).toBe(true);
    await button.hover();
    await page.mouse.down();
    await expect.poll(async () => (await status()).state).toBe('RECORDING');
    await expect(page.locator('.result')).toContainText('0:01');
    await page.mouse.move(10, 10);
    await page.mouse.up();
    await expect.poll(async () => (await status()).state, { timeout: 20000 }).toBe('FAILED');
    await expect(page.locator('.record-help')).toContainText('Check your audio input');
    await page.locator('.record-help summary').click();
    await expect(page.locator('.record-help details')).toContainText('No audible input');
    await page.evaluate(() => window.gupshup.request('record.discard'));
    await page.evaluate(() => window.gupshup.request('window.hide'));
    await page.evaluate(() => {
      const original = AudioContext.prototype.createOscillator;
      AudioContext.prototype.createOscillator = function () {
        document.body.dataset.tones = String(Number(document.body.dataset.tones || 0) + 1);
        return original.call(this);
      };
    });
    await page.evaluate(() => window.gupshup.request('record.toggle'));
    await expect.poll(popup).toBe(true);
    await expect.poll(async () => (await status()).state).toBe('RECORDING');
    await page.evaluate(() => window.gupshup.request('byte.set', { visible: true, size: 128 }));
    await expect.poll(popup).toBe(false);
    const companion = () => app.windows().find((w) => w.url().endsWith('#byte'));
    await expect.poll(() => !!companion()).toBe(true);
    await expect(companion()!.locator('.companion-meter time')).toContainText('0:0');
    await page.evaluate(() => window.gupshup.request('byte.set', { visible: false, size: 128 }));
    await expect.poll(popup).toBe(true);
    await page.evaluate(() => window.gupshup.request('byte.set', { visible: true, size: 128 }));
    await expect.poll(popup).toBe(false);
    await expect.poll(() => !!companion()).toBe(true);
    await expect(companion()!.locator('.companion-meter time')).toContainText('0:0');
    await page.evaluate(() => window.gupshup.request('record.toggle'));
    await expect(companion()!.locator('.byte-badge')).toHaveText('Failed', { timeout: 10000 });
    await expect(page.locator('.record-help')).toBeVisible();
    await expect(page.locator('.record-help summary')).toHaveText('Technical details');
    expect(await popup()).toBe(false);
    await expect(page.locator('body')).toHaveAttribute('data-tones', '6');
    await page.evaluate(async () => {
      await window.gupshup.request('record.discard');
      await window.gupshup.request('byte.set', { visible: false, size: 128 });
      const { settings } = await window.gupshup.request<InitData>('init');
      await window.gupshup.request('settings.save', { ...settings, soundEffects: false });
    });
    for (const close of ['Dismiss', 'Close', 'timeout']) {
      await page.evaluate(() => window.gupshup.request('record.toggle'));
      await expect.poll(async () => (await status()).state).toBe('RECORDING');
      await expect(overlay.locator('.meter-row')).toContainText('0:01');
      if (close === 'Dismiss') {
        await expect(overlay.locator('.floating')).toHaveCSS('height', '64px');
        await overlay.screenshot({ path: 'test-results/recording-overlay.png' });
      }
      await page.evaluate(() => window.gupshup.request('record.toggle'));
      await expect(overlay.getByRole('button', { name: 'Record again' })).toBeVisible({ timeout: 10000 });
      expect(await popup()).toBe(true);
      await expect(page.locator('body')).toHaveAttribute('data-tones', '6');
      if (close === 'Dismiss') {
        await overlay.screenshot({ path: 'test-results/failed-overlay.png' });
        await overlay.getByRole('button', { name: 'Record again' }).click();
        await expect.poll(async () => (await status()).state).toBe('RECORDING');
        await expect(overlay.locator('.meter-row')).toContainText('0:01');
        await overlay.getByRole('button', { name: 'Stop', exact: true }).click();
        await expect.poll(async () => (await status()).state).toBe('FAILED');
      }
      if (close !== 'timeout') {
        await overlay.getByRole('button', { name: close, exact: true }).click();
        await expect.poll(popup, { timeout: 1800 }).toBe(false);
        expect(await status()).toMatchObject({ state: 'IDLE', canRetry: false });
      } else {
        await expect.poll(popup, { timeout: 11000 }).toBe(false);
        expect(await status()).toMatchObject({ state: 'FAILED', canRetry: true });
        await page.evaluate(() => window.gupshup.request('record.discard'));
      }
    }
  } finally {
    await app.close();
  }
});
