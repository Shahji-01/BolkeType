import { test, expect, chromium } from '@playwright/test';
import { defaults } from '../../../../packages/shared/contracts';
import { accuracyWords } from '../../../../packages/shared/refinement';
import { localEdit } from '../../../../packages/shared/logic';

// Headless field semantics only. Native foreground and SendInput need windows-apps.spec.ts.
test('mixed-language draft text survives local Chromium editor types without submitting', async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const page = await browser.newPage();
    const settings = structuredClone(defaults);
    settings.mode = 'developer';
    settings.studio.terms = 'Rishabh';
    const text = localEdit('नमस्ते rishabh, use effect 🚀', settings.mode, accuracyWords(settings, []));
    expect(text).toBe('नमस्ते Rishabh, useEffect 🚀');
    for (const html of [
      '<textarea></textarea>',
      '<input>',
      '<div role="textbox" contenteditable="true" aria-multiline="true"></div>',
      '<div role="textbox" contenteditable="true"><p><br></p></div>',
      '<div role="textbox" contenteditable="plaintext-only"></div>',
    ]) {
      await page.setContent('<form onsubmit="this.dataset.sent=1;return false">' + html + '</form>');
      const field = page.getByRole('textbox');
      await field.focus();
      await page.keyboard.insertText(text);
      expect(
        await field.evaluate((el) =>
          el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement ? el.value : el.textContent,
        ),
      ).toBe(text);
      expect(await page.locator('form').getAttribute('data-sent')).toBeNull();
    }
  } finally {
    await browser.close();
  }
});
