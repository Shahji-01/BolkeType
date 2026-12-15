import { test, expect, _electron as electron } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import type { InitData } from '../../../../packages/shared/contracts';

test('quiet hands-free question produces an Ollama answer and playback in tray', async () => {
  const source = path.resolve('.local/question23.wav'),
    model = path.resolve('.local/model-validation/models');
  test.skip(
    !fs.existsSync(source) ||
      !fs.existsSync(path.join(model, 'small/.complete')) ||
      process.env.GUPSHUP_LOCAL_CHAT_TEST !== '1',
    'Needs local Ollama, Whisper and synthetic question',
  );
  const dir = fs.mkdtempSync(path.resolve('.local/reply-'));
  fs.symlinkSync(model, path.join(dir, 'models'), 'junction');
  const wav = fs.readFileSync(source),
    start = wav.indexOf('data') + 8;
  const samples = new Int16Array(wav.buffer, wav.byteOffset + start, wav.readUInt32LE(start - 4) / 2);
  const peak = samples.reduce((a, b) => Math.max(a, Math.abs(b)), 0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.round((samples[i] * 460) / peak);
  const clip = path.join(dir, 'quiet.wav');
  fs.writeFileSync(clip, wav);
  const executablePath = process.env.GUPSHUP_PACKAGED_EXE;
  const app = await electron.launch({
    executablePath,
    args: [
      ...(executablePath ? [] : ['.']),
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
      '--use-file-for-fake-audio-capture=' + clip,
    ],
    env: { ...process.env, GUPSHUP_TEST_DATA: dir },
  });
  try {
    const main = () => app.windows().find((w) => w.url().startsWith('file:') && !w.url().includes('#'));
    await expect.poll(() => !!main(), { timeout: 30000 }).toBe(true);
    const p = main()!;
    await p.getByText('Set up later', { exact: true }).click({ timeout: 30000 });
    await p.evaluate(async () => {
      const api = window.gupshup;
      const { settings } = await api.request<InitData>('init');
      await api.request('settings.save', {
        ...settings,
        localOnly: true,
        speechProvider: 'local',
        localModel: 'small',
        backgroundConversation: true,
        byteOllamaModel: 'byte-gemma:latest',
        byteInput: 'auto',
        byteSpeak: true,
        byteVoice: 'Kokoro · Mira (English)',
        byteWake: false,
        byteInterrupt: false,
        handsFreeShortcut: '',
      });
      await api.request('byte.set', { visible: true, size: 128 });
    });
    await p.reload();
    await p.getByRole('button', { name: 'Byte', exact: true }).click();
    const win = await app.browserWindow(p);
    await win.evaluate((w) => w.hide());
    await p.evaluate(() => window.gupshup.request('assistant.toggleConversation'));
    await expect(p.getByText('Hands-free · Background on')).toBeVisible();
    await expect(p.locator('.page-title')).toContainText(/hearing|thinking|transcribing/i, { timeout: 9500 });
    await expect(p.locator('article').first()).toContainText(/Paris/i, { timeout: 60000 });
    const byte = app.windows().find((w) => w.url().endsWith('#byte'))!;
    await expect(byte.locator('.byte-control')).toHaveAttribute('data-sync', 'true', { timeout: 30000 });
    await expect(p.locator('.page-title')).toContainText(/Background on|Hearing you/, { timeout: 30000 });
    expect(await win.evaluate((w) => w.isVisible())).toBe(false);
    await p.evaluate(() => window.gupshup.request('assistant.endConversation'));
  } finally {
    await app.close();
  }
});
