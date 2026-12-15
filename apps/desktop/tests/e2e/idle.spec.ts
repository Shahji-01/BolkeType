import { test, expect, _electron as electron } from '@playwright/test';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { InitData } from '../../../../packages/shared/contracts';

test('fresh idle desktop stays responsive when restored from the tray', async () => {
  const executablePath = process.env.GUPSHUP_PACKAGED_EXE;
  test.skip(!executablePath || process.platform !== 'win32', 'Packaged Windows desktop only');
  const folder = await fs.mkdtemp(path.resolve('.local/idle-'));
  const app = await electron.launch({
    executablePath,
    env: { ...process.env, GUPSHUP_TEST_DATA: folder },
  });
  try {
    const main = () => app.windows().find((w) => w.url().startsWith('file:') && !w.url().includes('#'));
    await expect.poll(() => !!main(), { timeout: 30000 }).toBe(true);
    const page = main()!;
    await page.getByRole('button', { name: 'Set up later' }).click();
    await expect(page.locator('.app-shell')).toBeVisible();
    const read = () => page.evaluate(() => window.gupshup.request<InitData>('init'));
    expect((await read()).settings.studio).toMatchObject({ fast: true, warm: true, idleUnload: true });
    const win = await app.browserWindow(page);
    await page.evaluate(() => {
      window.gupshup.subscribe((event) => {
        if (event.type === 'window.visibility') document.body.dataset.nativeVisible = String(event.visible);
      });
    });
    await win.evaluate((w) => w.hide());
    await expect(page.locator('body')).toHaveAttribute('data-native-visible', 'false');
    // Include Electron helpers and the engine. The summed working set can count shared pages twice.
    const sample = await promisify(execFile)(path.resolve('.venv/Scripts/python.exe'), [
      '-c',
      `import psutil,sys,time
root=psutil.Process(int(sys.argv[1]))
time.sleep(2)
group=[root,*root.children(recursive=True)]
for p in group: p.cpu_percent()
time.sleep(12)
alive=[p for p in group if p.is_running()]
print('Hidden fresh profile, no model: CPU %', round(sum(p.cpu_percent() for p in alive)/psutil.cpu_count(),2),
      'summed working sets MiB', round(sum(p.memory_info().rss for p in alive)/1048576),
      'unique resident MiB', round(sum(p.memory_full_info().uss for p in alive)/1048576))`,
      String(app.process().pid),
    ]);
    console.log(sample.stdout.trim());
    await win.evaluate((w) => w.show());
    await expect(page.locator('body')).toHaveAttribute('data-native-visible', 'true');
    await page.getByRole('button', { name: 'Byte', exact: true }).click();
    await expect(page.getByLabel('Ask Byte', { exact: true })).toBeVisible();
    expect((await read()).snapshot.state).toBe('IDLE');
  } finally {
    await app.close();
  }
});
