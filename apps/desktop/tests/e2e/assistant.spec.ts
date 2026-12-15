import { test, expect, _electron as electron } from '@playwright/test';
import path from 'node:path';
import type { InitData } from '../../../../packages/shared/contracts';
import fs from 'node:fs';

const executablePath = process.env.GUPSHUP_PACKAGED_EXE;
for (const voice of [false, true])
  test(
    voice
      ? 'Byte transcribes a voice question without inserting it'
      : 'Byte chat, local voices, aliases and editable unsent drafts',
    async () => {
      const directory = voice
        ? path.resolve('.local/model-validation')
        : path.resolve('.local', 'assistant-' + Date.now());
      test.skip(
        voice && !fs.existsSync(path.join(directory, 'models/small/.complete')),
        'Requires local Small',
      );
      const app = await electron.launch({
        executablePath,
        args: [
          ...(executablePath ? [] : ['.']),
          '--use-fake-ui-for-media-stream',
          '--use-fake-device-for-media-stream',
          '--use-file-for-fake-audio-capture=' + path.resolve('.local/fixture.wav'),
        ],
        env: { ...process.env, GUPSHUP_TEST_DATA: directory },
      });
      try {
        const main = () => app.windows().find((p) => p.url().startsWith('file:') && !p.url().includes('#'));
        await expect.poll(() => !!main(), { timeout: 40000 }).toBe(true);
        const page = main()!;
        await expect(page.locator('.onboarding,.app-shell')).toBeVisible({ timeout: 50000 });
        const read = () => page.evaluate(() => window.gupshup.request<InitData>('init'));
        const data = await read();
        await page.evaluate(
          ({ s, voice }) =>
            window.gupshup.request('settings.save', {
              ...s,
              onboarded: true,
              enhancementProvider: 'none',
              localOnly: true,
              speechProvider: 'local',
              insertion: 'auto',
              byteSpeak: !voice,
              byteContacts: 'Rahul | +919000000000 | example@example.org',
              bytePermission: 'ask',
            }),
          { s: data.settings, voice },
        );
        await page.reload();
        const button = (name: string) => page.getByRole('button', { name, exact: true });
        await button('Byte').click();
        if (voice) {
          await button('Hold for Byte chat').hover();
          await page.mouse.down();
          await expect.poll(async () => (await read()).snapshot.state).toBe('RECORDING');
          // The user can move off the button or shift focus within the app while still holding.
          await page.getByLabel('Ask Byte', { exact: true }).focus();
          await page.mouse.move(24, 120);
          await expect(page.locator('.result')).toContainText('0:08', { timeout: 15000 });
          await page.mouse.up();
          await expect(page.locator('.byte-exchange')).toContainText(/local dictation test/i, {
            timeout: 50000,
          });
          const after = await read();
          expect(after.history.length).toBe(data.history.length);
          expect(after.snapshot.text).toBe('');
          expect(after.snapshot.assistant).toBe('chat');
          return;
        }
        const field = page.getByLabel('Ask Byte', { exact: true });
        await field.fill('Hello Byte');
        await button('Ask Byte').click();
        await expect(page.locator('.byte-exchange')).toContainText('Hi!');
        await expect(button('Stop voice')).toBeVisible();
        await button('Stop voice').click();
        await button('Preferences').click();
        await expect(page.getByLabel('Response language')).toBeVisible();
        await expect
          .poll(async () => page.getByLabel('Spoken replies').locator('option').count(), { timeout: 12000 })
          .toBeGreaterThan(2);
        await page.getByLabel('Spoken replies').selectOption('off');
        await button('Save settings').click();
        await expect.poll(async () => (await read()).settings.byteSpeak).toBe(false);
        await page
          .getByRole('navigation', { name: 'Main navigation' })
          .getByText('Byte', { exact: true })
          .click();
        await button('Actions').click();
        await field.fill('WhatsApp pe Rahul ko message kar ki main late aaunga');
        await button('Run action').click();
        await expect(page.getByLabel('Phone with country code')).toHaveValue('+919000000000');
        await expect(page.getByRole('textbox', { name: 'Message', exact: true })).toHaveValue(
          'main late aaunga',
        );
        await page.getByRole('textbox', { name: 'Message', exact: true }).fill('Changed for review');
        await page.screenshot({ path: 'test-results/byte-draft.png' });
        await button('Discard').click();
        await expect(page.locator('.byte-exchange').last()).toContainText('Draft discarded');
        await field.fill('Write an email requesting leave');
        await button('Run action').click();
        await expect(page.getByRole('textbox', { name: 'Subject', exact: true })).toHaveValue(
          'Leave request',
        );
        await expect(button('Review draft')).toBeDisabled();
        await button('Clear conversation').click();
        await expect(page.locator('.byte-exchange')).toHaveCount(0);
        await page.screenshot({ path: 'test-results/byte-chat.png' });
      } finally {
        await app.close();
      }
    },
  );
