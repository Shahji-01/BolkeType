import { test, expect, _electron as electron } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import type { InitData } from '../../../../packages/shared/contracts';

test('speech release benchmark with a pause and a spoken tail', async () => {
  test.setTimeout(210000);
  const model = path.resolve('.local/model-validation/models'),
    fixture = path.resolve('.local/fixture.wav');
  test.skip(
    !fs.existsSync(fixture) || !fs.existsSync(path.join(model, 'small/.complete')),
    'Requires local synthetic speech fixture',
  );
  const folder = fs.mkdtempSync(path.resolve('.local/speed-'));
  fs.symlinkSync(model, path.join(folder, 'models'), 'junction');
  const input = fs.readFileSync(fixture);
  const pcm = input.indexOf('data') + 8,
    rate = input.readUInt32LE(24) * 2;
  const tail = process.env.GUPSHUP_SPOKEN_TAIL === '1';
  const padded = Buffer.concat([
    tail ? input : input.subarray(0, pcm + Math.floor((3.65 * rate) / 2) * 2),
    Buffer.alloc(rate * 10),
  ]);
  padded.writeUInt32LE(padded.length - 8, 4);
  padded.writeUInt32LE(padded.length - pcm, pcm - 4);
  const audio = path.join(folder, 'pause.wav');
  fs.writeFileSync(audio, padded);
  const executablePath = process.env.GUPSHUP_PACKAGED_EXE;
  const app = await electron.launch({
    executablePath,
    args: [
      ...(executablePath ? [] : ['.']),
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
      '--use-file-for-fake-audio-capture=' + audio,
    ],
    env: { ...process.env, GUPSHUP_TEST_DATA: folder },
  });
  try {
    const main = () => app.windows().find((w) => w.url().startsWith('file:') && !w.url().includes('#'));
    await expect.poll(() => !!main(), { timeout: 40000 }).toBe(true);
    const p = main()!;
    await p.locator('.onboarding,.app-shell').first().waitFor({ timeout: 50000 });
    await p.getByRole('button', { name: 'Check my setup' }).click();
    await p.getByRole('button', { name: 'Apply and try dictation' }).click({ timeout: 20000 });
    await expect(p.getByRole('button', { name: 'Start sample dictation' })).toBeVisible();
    const checked = await p.evaluate(async () => (await window.gupshup.request<InitData>('init')).settings);
    expect(checked).toMatchObject({
      localModel: 'small',
      insertion: 'auto',
      byteLanguage: 'en',
      studio: { warm: true, fast: true, live: true },
    });
    await p.getByRole('button', { name: 'Set up later' }).click();
    await p.locator('.app-shell').waitFor();
    const paused = [
      [false, 4200],
      [false, 8400],
      [true, 4200],
      [true, 8400],
    ] as const;
    const spoken = [
      [true, 8100],
      [true, 8400],
      [true, 8700],
    ] as const;
    for (const [fast, ms] of tail ? spoken : paused) {
      await p.evaluate(
        async ({ fast, tail }) => {
          const api = window.gupshup;
          const s = (await api.request<InitData>('init')).settings;
          await api.request('settings.save', {
            ...s,
            onboarded: true,
            language: tail ? 'auto' : 'en',
            soundEffects: false,
            insertion: 'preview',
            silenceStop: 0,
            shortcut: 'Control+Shift+F8',
            openShortcut: 'Control+Shift+F9',
            pasteShortcut: 'Control+Shift+F10',
            pushShortcut: '',
            chatShortcut: '',
            actionShortcut: '',
            studio: { ...s.studio, fast, live: fast, warm: fast },
          });
        },
        { fast, tail },
      );
      await p.reload();
      await p.locator('.app-shell').waitFor();
      await p.evaluate(() => window.gupshup.request('record.toggle'));
      await expect
        .poll(() => p.evaluate(async () => (await window.gupshup.request<InitData>('init')).snapshot.state))
        .toBe('RECORDING');
      const started = Date.now();
      if (fast && ms === 8400)
        await expect(p.locator('.live-preview').first()).toContainText(/local dictation test/i, {
          timeout: 7500,
        });
      await p.waitForTimeout(Math.max(0, ms - (Date.now() - started)));
      const result = await p.evaluate(async () => {
        const api = window.gupshup;
        return await new Promise<{ elapsed: number; text: string; early: number }>((resolve, reject) => {
          const t = performance.now();
          const off = api.subscribe((e) => {
            if (e.type !== 'state') return;
            if (e.snapshot.state === 'FAILED') {
              off();
              reject(Error(e.snapshot.error));
            }
            if (e.snapshot.state === 'COMPLETED') {
              const elapsed = Math.round(performance.now() - t);
              off();
              void api
                .request<{ preprocessedMs: number }>('studio.hardware')
                .then((d) => resolve({ elapsed, text: e.snapshot.text, early: d.preprocessedMs }));
            }
          });
          void api.request('record.toggle').catch(reject);
        });
      });
      console.log({ fast, ms, ...result });
      expect(result.text).toMatch(/local dictation test/i);
      if (tail) expect(result.text).toMatch(/refresh token rotation/i);
      if (fast && ms === 8400) expect(result.early).toBeGreaterThan(2500);
    }
  } finally {
    await app.close();
  }
});
