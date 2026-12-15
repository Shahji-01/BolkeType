import { test, expect, _electron as electron } from '@playwright/test';
import path from 'node:path';
import fs from 'node:fs';
test('Switch and Dot keep their identity, controls and animated expressions', async () => {
  const dir = fs.mkdtempSync(path.resolve('.local/pets14-'));
  const executablePath = process.env.GUPSHUP_PACKAGED_EXE;
  const start = () =>
    electron.launch({
      executablePath,
      args: executablePath ? [] : ['.'],
      env: { ...process.env, GUPSHUP_TEST_DATA: dir },
    });
  let app = await start();
  try {
    const main = () => app.windows().find((w) => w.url().startsWith('file:') && !w.url().includes('#'));
    await expect.poll(() => !!main(), { timeout: 45000 }).toBe(true);
    const p = main()!;
    await p.getByText('Set up later', { exact: true }).click({ timeout: 30000 });
    await p.getByRole('button', { name: 'Settings', exact: true }).click();
    const picker = p.locator('.companion-picker');
    await picker.waitFor();
    await picker
      .locator('img')
      .evaluateAll((imgs) => Promise.all(imgs.map((el) => (el as HTMLImageElement).decode())));
    await picker.screenshot({ path: '.local/companions14.png' });
    await picker.getByRole('button', { name: 'Switch', exact: true }).click();
    await picker.getByText('Show Switch').click();
    const pet = () => app.windows().find((w) => w.url().endsWith('#byte'));
    await expect.poll(() => !!pet()).toBe(true);
    for (const [name, size] of [
      ['Switch', 96],
      ['Dot', 176],
    ] as const) {
      await picker.getByRole('button', { name, exact: true }).click();
      await expect(picker.getByText('Hide ' + name)).toBeVisible();
      await picker.locator('select').selectOption(String(size));
      const b = pet()!;
      await expect(b.locator('.byte-art')).toHaveAttribute('data-model', name);
      await expect.poll(() => b.evaluate(() => window.innerWidth)).toBe(size);
      await b.locator('img').evaluate((el) => (el as HTMLImageElement).decode());
      await expect(b.locator('img')).toHaveAttribute('src', './' + name.toLowerCase() + '.png');
      await b.waitForTimeout(400);
      await b.screenshot({ path: '.local/' + name + '-rest.png', omitBackground: true });
      await b.locator('.byte-control').dispatchEvent('pointerover', { clientX: 35, clientY: 24 });
      await expect(b.locator('.byte-art')).toHaveAttribute('data-reaction', /curious|wink/);
      await b.locator('.byte-control').dispatchEvent('pointerout');
      await app.evaluate(({ BrowserWindow }) => {
        const w = BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().endsWith('#byte'))!;
        w.webContents.send('gupshup:event', { type: 'byte.state', state: 'RECORDING' });
        w.webContents.send('gupshup:event', { type: 'level', level: 0.77, duration: 1 });
      });
      await expect(b.locator('.companion-meter')).toBeVisible();
      await b.waitForTimeout(280);
      await expect(b.locator('.byte-art')).toHaveAttribute('data-model', name);
      await b.screenshot({ path: '.local/' + name + '-meter.png', omitBackground: true });
      await app.evaluate(({ BrowserWindow }) =>
        BrowserWindow.getAllWindows()
          .find((w) => w.webContents.getURL().endsWith('#byte'))!
          .webContents.send('gupshup:event', { type: 'byte.state', state: 'IDLE' }),
      );
    }
    await app.close();
    app = await start();
    await expect.poll(() => !!pet(), { timeout: 45000 }).toBe(true);
    await expect(pet()!.locator('.byte-art')).toHaveAttribute('data-model', 'Dot');
    await main()!.evaluate(() => window.gupshup.request('byte.set', { visible: false, size: 128 }));
    await expect.poll(() => !!pet()).toBe(false);
  } finally {
    await app.close();
  }
});
