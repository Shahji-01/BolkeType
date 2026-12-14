import { app, Notification } from 'electron';
import { existsSync } from 'node:fs';
import path from 'node:path';

let pending: Promise<string> | undefined;
let started = false;
export async function checkUpdates() {
  if (
    !app.isPackaged ||
    !existsSync(path.join(process.resourcesPath, 'app-update.yml')) ||
    process.env.GUPSHUP_TEST_DATA
  )
    return 'Updates require an installed Windows release.';
  if (pending) return pending;
  pending = (async () => {
    const { autoUpdater } = await import('electron-updater');
    if (!started) {
      started = true;
      autoUpdater.logger = null;
      autoUpdater.autoDownload = false;
      autoUpdater.autoInstallOnAppQuit = true;
      autoUpdater.allowDowngrade = false;
      autoUpdater.on('error', () => {});
      autoUpdater.on('update-downloaded', () =>
        new Notification({
          title: 'GupShup Likho update ready',
          body: 'Quit the app to install the downloaded release.',
        }).show(),
      );
    }
    const result = await autoUpdater.checkForUpdates();
    if (!result?.isUpdateAvailable) return 'No newer published version found.';
    await autoUpdater.downloadUpdate();
    return 'Update ready. Quit GupShup Likho to install it.';
  })()
    .catch(
      () => 'Could not check or download a release. Check your connection and GitHub release availability.',
    )
    .finally(() => {
      pending = undefined;
    });
  return pending;
}
