import { test, expect, _electron as electron } from '@playwright/test';
import path from 'node:path';
import fs from 'node:fs';
import type { InitData } from '../../../../packages/shared/contracts';

test('voice tuning, local model benchmark, revision and undo', async () => {
  test.setTimeout(240000);
  const model = path.resolve('.local/model-validation/models'),
    clip = path.resolve('.local/fixture.wav');
  test.skip(
    !fs.existsSync(path.join(model, 'small/.complete')) || !fs.existsSync(clip),
    'Local speech fixture needed',
  );
  const dir = fs.mkdtempSync(path.resolve('.local/tune-'));
  fs.symlinkSync(model, path.join(dir, 'models'), 'junction');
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
    await expect.poll(() => !!main(), { timeout: 40000 }).toBe(true);
    const page = main()!;
    await page.locator('.onboarding').waitFor({ timeout: 45000 });
    const button = (name: string) => page.getByRole('button', { name, exact: true });
    const read = () => page.evaluate(() => window.gupshup.request<InitData>('init'));
    const s = (await read()).settings;
    await page.evaluate((settings) => window.gupshup.request('settings.save', settings), {
      ...s,
      theme: 'dark',
      insertion: 'preview',
      onboarded: true,
      byteOllamaModel: process.env.GUPSHUP_EDIT_MODEL || '',
      soundEffects: false,
      shortcut: 'Control+Shift+F8',
      chatShortcut: '',
      pushShortcut: '',
      actionShortcut: '',
      openShortcut: 'Control+Shift+F9',
      pasteShortcut: 'Control+Shift+F10',
    });
    await page.reload();
    await button('Byte').click();
    await expect(page.locator('.byte-welcome')).toBeVisible();
    await page.waitForTimeout(700);
    await page.screenshot({ path: '.local/byte17.png' });
    await button('Settings').click();
    await button('Tuning').click();
    await page.getByText('Compare installed models').click();
    await button('Benchmark my voice').click();
    await page.getByRole('button', { name: /Stop · 3\./ }).click({ timeout: 13000 });
    await expect(page.locator('.voice-tools details')).toContainText('word match', { timeout: 55000 });
    await page.getByText('Compare installed models').click();
    await page.screenshot({ path: '.local/tune17.png' });
    for (let i = 0; i < 5; i++) {
      await button('Record sentence').click({ timeout: 30000 });
      await page.getByRole('button', { name: /Stop · 3\./ }).click({ timeout: 13000 });
    }
    await button('Apply to draft').click({ timeout: 30000 });
    await button('Save settings').click();
    await expect(page.getByText('Settings saved', { exact: true })).toBeVisible();
    expect((await read()).history).toHaveLength(0);
    await button('Home').click();
    const output = page.getByLabel('Output style');
    await output.selectOption('Technical Hinglish');
    await expect.poll(async () => (await read()).settings.studio.output).toBe('Technical Hinglish');
    await output.selectOption('Original');
    await expect.poll(async () => (await read()).settings.studio.output).toBe('Original');
    await button('Start dictating').click();
    await expect(page.locator('.result')).toContainText('0:04', { timeout: 14000 });
    await button('Finish dictation').click();
    const area = page.getByLabel('Current transcript');
    await area.waitFor({ timeout: 40000 });
    await area.fill('I cannot attend the meeting today.');
    await page.getByText('Refine with Byte', { exact: true }).click();
    await page.getByLabel('Editing instruction').fill('Replace today with tomorrow');
    await button('Preview edit').click();
    await expect(area).toHaveValue('I cannot attend the meeting today.');
    await button('Use revision').click();
    await expect(area).toHaveValue('I cannot attend the meeting tomorrow.');
    await button('Undo edit').click();
    await expect(area).toHaveValue('I cannot attend the meeting today.');
    await page.getByLabel('Editing instruction').fill('Make this more polite and suggest tomorrow.');
    await button('Preview edit').click();
    if (process.env.GUPSHUP_EDIT_MODEL) {
      await button('Use revision').click({ timeout: 95000 });
      expect(await area.inputValue()).toMatch(/tomorrow/i);
      await button('Undo edit').click();
      await expect(area).toHaveValue('I cannot attend the meeting today.');
      await area.fill('Please review the React code tomorrow at 3 PM.');
      await button('Technical Hinglish').click();
      await button('Preview edit').click();
      await button('Use revision').or(page.locator('.revision [role=alert]')).waitFor({ timeout: 95000 });
      expect(await page.locator('.revision [role=alert]').allTextContents()).toEqual([]);
      await expect(page.locator('.revision-pair > div').last()).toContainText(/kal/i);
      await expect(page.locator('.revision-pair > div').last()).toContainText('React');
      await expect(page.locator('.revision-pair > div').last()).toContainText('3');
      console.log('Synthetic rewrite', await page.locator('.revision-pair > div').last().innerText());
    } else await expect(page.locator('.revision')).toContainText('Ollama');
    // Test the clipboard path without writing any fixture text to the system clipboard.
    await app.evaluate(({ clipboard }) => {
      Object.defineProperty(clipboard, 'writeText', { value: async () => {}, configurable: true });
    });
    for (let i = 0; i < 3; i++) {
      await button('Start dictating').click();
      await expect(page.locator('.result')).toContainText('0:04', { timeout: 16000 });
      await button('Finish dictation').click();
      await expect(area).toHaveValue(/local dictation test/i, { timeout: 35000 });
      await area.fill((await area.inputValue()).replace(/local/i, 'LocalLab'));
      await button('Copy text').click();
      await expect(page.getByText('Copied to clipboard', { exact: true })).toBeVisible();
      if (i < 2) await expect(button('Remember')).toHaveCount(0);
    }
    await expect(button('Remember')).toBeVisible();
    expect((await read()).vocabulary).toHaveLength(0);
    await button('Remember').click();
    await expect.poll(async () => (await read()).vocabulary.map((v) => v.preferred)).toContain('LocalLab');
  } finally {
    await app.close();
  }
});
