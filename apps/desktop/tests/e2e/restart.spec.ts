import { test, expect, _electron as electron } from '@playwright/test';
import path from 'node:path';
import fs from 'node:fs';
import type { InitData } from '../../../../packages/shared/contracts';
test('a renderer interruption leaves encrypted recovery and never resumes recording', async () => {
  const dir = fs.mkdtempSync(path.resolve('.local/restore14-'));
  const model = path.resolve('.local/model-validation/models'),
    fixture = path.resolve('.local/fixture.wav');
  test.skip(
    !fs.existsSync(fixture) || !fs.existsSync(path.join(model, 'small/.complete')),
    'Local audio and model needed',
  );
  fs.symlinkSync(model, path.join(dir, 'models'), 'junction');
  const executablePath = process.env.GUPSHUP_PACKAGED_EXE;
  const app = await electron.launch({
    executablePath,
    args: [
      ...(executablePath ? [] : ['.']),
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
      '--use-file-for-fake-audio-capture=' + fixture,
    ],
    env: { ...process.env, GUPSHUP_TEST_DATA: dir },
  });
  try {
    const main = () => app.windows().find((w) => w.url().startsWith('file:') && !w.url().includes('#'));
    await expect.poll(() => !!main(), { timeout: 40000 }).toBe(true);
    const p = main()!;
    await p.locator('.onboarding').waitFor({ timeout: 30000 });
    await p.evaluate(async () => {
      const s = (await window.gupshup.request<InitData>('init')).settings;
      await window.gupshup.request('settings.save', {
        ...s,
        onboarded: true,
        insertion: 'preview',
        soundEffects: false,
        studio: { ...s.studio, recover: true },
      });
    });
    await p.reload();
    await p.locator('.app-shell').waitFor();
    await p.evaluate(() => window.gupshup.request('record.toggle'));
    const recovery = path.join(dir, 'recording-recovery');
    await expect
      .poll(() => fs.existsSync(recovery) && fs.readdirSync(recovery).some((name) => name.endsWith('.bin')), {
        timeout: 25000,
      })
      .toBe(true);
    await app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()
        .find((w) => w.webContents.getURL().startsWith('file:') && !w.webContents.getURL().includes('#'))!
        .webContents.forcefullyCrashRenderer(),
    );
    await expect
      .poll(
        () =>
          app.evaluate(async ({ BrowserWindow }) => {
            const w = BrowserWindow.getAllWindows().find(
              (w) => w.webContents.getURL().startsWith('file:') && !w.webContents.getURL().includes('#'),
            );
            if (!w || w.webContents.isCrashed() || w.webContents.isLoading()) return null;
            return w.webContents
              .executeJavaScript("window.gupshup.request('init').then(v=>v.snapshot.state)")
              .catch(() => null);
          }),
        { timeout: 25000 },
      )
      .toBe('CANCELLED');
    expect(fs.readdirSync(recovery).filter((name) => name.endsWith('.bin'))).toHaveLength(1);
  } finally {
    await app.close();
  }
});
