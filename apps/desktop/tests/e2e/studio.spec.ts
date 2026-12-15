import { chromium } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import { test, expect, _electron as electron } from '@playwright/test';
import path from 'node:path';
import { encryptVoice } from '../../../../packages/shared/transfer';
import fs from 'node:fs';
import type { InitData } from '../../../../packages/shared/contracts';
test('Studio settings, local notes, routines and recording', async () => {
  test.setTimeout(320000);
  const fixture = path.resolve('.local/model-validation/models');
  const audio = path.resolve('.local/fixture.wav');
  const speech = fs.existsSync(path.join(fixture, 'small/.complete')) && fs.existsSync(audio);
  const folder = path.resolve('.local/studio-' + Date.now());
  fs.mkdirSync(folder, { recursive: true });
  if (speech) fs.symlinkSync(fixture, path.join(folder, 'models'), 'junction');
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
    await p.evaluate(async () => {
      const api = window.gupshup;
      const s = (await api.request<InitData>('init')).settings;
      await api.request('settings.save', {
        ...s,
        onboarded: true,
        shortcut: 'Control+Alt+F9',
        openShortcut: 'Control+Alt+F10',
        pasteShortcut: 'Control+Alt+F11',
        chatShortcut: '',
        actionShortcut: '',
        pushShortcut: '',
        byteSpeak: false,
        bytePermission: 'restricted',
        insertion: 'preview',
      });
    });
    await p.reload();
    const click = (name: string) => p.getByRole('button', { name, exact: true }).first().click();
    await click('Studio');
    await p.getByRole('textbox', { name: 'Source', exact: true }).fill('get account id');
    await click('Build preview');
    await expect(p.getByRole('textbox', { name: 'Preview', exact: true })).toHaveValue(/Approach for Codex/);
    await click('Pocket');
    await click('Create pairing code');
    await expect(p.getByLabel('Your pairing text')).toHaveValue(/^BP1/, { timeout: 10000 });
    if (process.env.GUPSHUP_PAIR_TEST === '1') {
      const browser = await chromium.launch({
        channel: 'chrome',
        args: [
          '--use-fake-ui-for-media-stream',
          '--use-fake-device-for-media-stream',
          '--use-file-for-fake-audio-capture=' + audio,
        ],
      });
      try {
        const peer = await browser.newPage({ viewport: { width: 390, height: 844 } });
        peer.setDefaultTimeout(12000);
        await peer.goto(pathToFileURL(path.resolve('release/website/pocket.html')).href);
        await peer.locator('summary').click();
        const qr = await p.locator('.pocket-link img').getAttribute('src');
        await peer.getByLabel('Scan pairing QR image').setInputFiles({
          name: 'code.png',
          mimeType: 'image/png',
          buffer: Buffer.from(qr!.split(',')[1], 'base64'),
        });
        await expect(peer.getByPlaceholder('Paste Studio code')).toHaveValue(/^BP1/);
        await peer.getByText('Use pairing text', { exact: true }).click();
        await expect(peer.getByLabel('Your pairing text')).toHaveValue(/^BP1/, { timeout: 10000 });
        await p
          .getByPlaceholder('Paste Pocket reply')
          .fill(await peer.getByLabel('Your pairing text').inputValue());
        await click('Use pairing text');
        await expect(p.locator('.pocket-link [role=status]')).toContainText('Compare', { timeout: 20000 });
        await expect(peer.locator('#pair [role=status]')).toHaveText(
          (await p.locator('.pocket-link [role=status]').textContent())!,
        );
        await click('Codes match');
        await peer.getByText('Codes match', { exact: true }).click();
        await click('Send text');
        await expect(peer.locator('textarea')).toHaveValue(/Approach for Codex/);
        await peer.locator('textarea').fill('नमस्ते Byte');
        await peer.getByText('Send text', { exact: true }).click();
        await expect(p.locator('.studio')).toContainText('नमस्ते Byte');
        await click('Discard');
        await peer.locator('#record').click();
        await expect(peer.locator('#record')).toHaveText('Stop recording');
        await peer.waitForTimeout(4200);
        await peer.locator('#record').click();
        await expect(peer.locator('#clip')).toBeEnabled();
        await peer.getByText('Send voice clip', { exact: true }).click();
        await expect(p.locator('.studio')).toContainText('Voice clip received');
        await click('Discard');
        console.log('Electron and Chrome Pocket verified QR, bilingual messages and recorded audio');
      } finally {
        await browser.close();
      }
    } else await click('Disconnect');
    await click('Write');
    await click('camelCase');
    await expect(p.getByRole('textbox', { name: 'Preview', exact: true })).toHaveValue('getAccountId');
    await click('Save note');
    await expect(p.locator('.studio-status')).toContainText('encrypted');
    expect(fs.readFileSync(path.join(folder, 'studio-library.bin')).includes('getAccountId')).toBe(false);
    await click('Library');
    await expect(p.locator('.studio')).toContainText('getAccountId');
    if (process.env.GUPSHUP_LOCAL_CHAT_TEST === '1') {
      await p.getByLabel('Search library').fill('account');
      await click('Find related notes');
      await expect(p.locator('.studio-status')).toContainText('Closest notes', { timeout: 95000 });
    }
    await click('Routines');
    await p.getByLabel('Routine name').fill('Start');
    await click('Move step 2 up');
    await expect(p.getByLabel('Step 1', { exact: true })).toHaveValue('Open Google');
    await click('Save routine');
    await expect(p.locator('.studio')).toContainText('Run routine Start');
    await click('Personalize');
    await p.getByLabel('Writing sample').fill('Hey Rahul! Thanks for helping with my demo.');
    await click('Learn style and clear sample');
    await expect(p.getByLabel('Writing sample')).toHaveValue('');
    await click('Save as default profile');
    await expect(p.locator('.studio-status')).toContainText('saved');
    const preferences = await p.evaluate(
      async () => (await window.gupshup.request<InitData>('init')).settings.studio,
    );
    expect(preferences.activeProfile).toBe('Personal');
    expect(preferences.profiles[0].tone).toBe('Conversational');
    expect(JSON.stringify(preferences)).not.toContain('Rahul');
    await click('Turn off');
    await expect(p.getByRole('button', { name: 'Use by default' })).toBeVisible();
    await p.getByLabel('Show recent speech', { exact: false }).check();
    await p.getByLabel('Save encrypted recovery', { exact: false }).check();
    await p.getByLabel('Pause for review', { exact: false }).check();
    await click('Save changes');
    await expect(p.locator('.studio-status')).toContainText('saved');
    await click('Write');
    await p.screenshot({ path: '.local/studio10.png' });
    await p.setViewportSize({ width: 900, height: 650 });
    for (const tab of ['Personalize', 'Routines', 'Library', 'Privacy', 'Meetings', 'Pocket', 'Write']) {
      await click(tab);
      expect(await p.locator('.studio').evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThan(3);
    }
    if (speech) {
      const voice = await encryptVoice(
        'test audio passphrase',
        Uint8Array.from(fs.readFileSync(audio)).buffer,
      );
      await p.getByRole('textbox', { name: 'Source', exact: true }).fill('');
      await p.getByText('Byte Pocket · encrypted file transfer').click();
      await p.getByLabel('Transfer passphrase').fill('test audio passphrase');
      await p.getByLabel('Open encrypted note').setInputFiles({
        name: 'test.byte',
        mimeType: 'application/octet-stream',
        buffer: Buffer.from(await voice.arrayBuffer()),
      });
      await expect(p.getByRole('textbox', { name: 'Source', exact: true })).toHaveValue(
        /local dictation test/i,
        {
          timeout: 45000,
        },
      );
      await click('Meetings');
      await expect(p.getByRole('button', { name: 'Start meeting' })).toBeDisabled();
      await p.getByLabel('Everyone has agreed', { exact: false }).check();
      await click('Start meeting');
      await p.waitForTimeout(9200);
      await click('Stop recording');
      await expect(p.getByLabel('Meeting transcript')).toHaveValue(/local dictation test/i, {
        timeout: 50000,
      });
      await click('Home');
      await p.evaluate(() => window.gupshup.request('record.toggle'));
      const dir = path.join(folder, 'recording-recovery');
      const files = () => (fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.bin')) : []);
      await expect.poll(() => files().length, { timeout: 20000 }).toBe(1);
      await expect(p.locator('.live-preview')).toContainText(/\w+ .+/, { timeout: 30000 });
      await p.evaluate(() => window.gupshup.request('record.toggle'));
      await expect(p.getByLabel('Current transcript')).toHaveValue(/\w+ .+/, { timeout: 45000 });
      await expect.poll(() => files().length).toBe(0);
      await p.evaluate(() => window.gupshup.request('record.toggle'));
      await p.waitForTimeout(8750);
      const file = path.join(dir, files()[0]),
        saved = fs.readFileSync(file);
      expect(saved.includes('UklGR')).toBe(false);
      await p.evaluate(() => window.gupshup.request('record.cancel'));
      await expect.poll(() => files().length).toBe(0);
      fs.writeFileSync(file, saved);
      const list = await p.evaluate(() =>
        window.gupshup.request<{ id: string }[]>('studio.recover', { action: 'list' }),
      );
      const recovered = await p.evaluate(
        (id) => window.gupshup.request<string>('studio.recover', { action: 'decode', id }),
        list[0].id,
      );
      expect(recovered).toMatch(/local dictation test/i);
      await p.evaluate(
        (id) => window.gupshup.request('studio.recover', { action: 'delete', id }),
        list[0].id,
      );
      expect(files()).toHaveLength(0);
      const past = await p.evaluate(async () => {
        const api = window.gupshup;
        const last = (await api.request<InitData>('init')).history[0];
        await api.request('history.edit', { id: last.id, text: 'Edited value' });
        const [before] = await api.request<{ original: string }[]>('history.revisions', { id: last.id });
        return before.original === last.final;
      });
      expect(past).toBe(true);
      console.log('Pocket voice and history revisions passed');
      console.log('Local encrypted recovery and cleanup passed');
      console.log('Synthetic meeting, live preview and final transcript passed');
      if (process.env.GUPSHUP_LOCAL_CHAT_TEST === '1') {
        await p.evaluate(async () => {
          const api = window.gupshup;
          const s = (await api.request<InitData>('init')).settings;
          await api.request('settings.save', {
            ...s,
            localOnly: true,
            byteOllamaModel: 'byte-local:latest',
            byteSpeak: false,
            byteInput: 'en',
          });
        });
        await p.reload();
        await click('Byte');
        await click('Start hands-free chat');
        await expect(p.getByRole('button', { name: 'Stop conversation' })).toBeVisible();
        await p.keyboard.press('Escape');
        await expect(p.getByRole('button', { name: 'Start hands-free chat' })).toBeVisible();
        await p.bringToFront();
        const result = await p.evaluate(
          async (bytes) => {
            const api = window.gupshup;
            let answer = '';
            const off = api.subscribe((event) => {
              if (event.type === 'assistant.reply') answer = event.reply.answer;
            });
            try {
              const session = await api.request<number>('assistant.toggleConversation');
              const ok = await api.request('assistant.listen', {
                session,
                audio: new Uint8Array(bytes).buffer,
                conversation: true,
              });
              await api.request('assistant.endConversation');
              return { ok, answered: /[A-Za-z]{2,}/.test(answer) && !/[ऀ-ॿ]/.test(answer) };
            } finally {
              off();
            }
          },
          Array.from(fs.readFileSync(audio)),
        );
        expect(result).toEqual({ ok: true, answered: true });
        console.log('Local embedding search, chat start, Escape and Whisper to Ollama reply passed');
      }
    }
  } finally {
    await app.close();
  }
});
