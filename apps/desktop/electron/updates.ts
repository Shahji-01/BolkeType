import { app, Notification } from 'electron';
import { existsSync, readFileSync } from 'node:fs';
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
  // Only a signed distribution has a publisher identity for electron-updater
  // to compare against the downloaded Windows executable.
  try {
    const config = readFileSync(path.join(process.resourcesPath, 'app-update.yml'), 'utf8');
    if (!/^publisherName:[ \t]*(?:\r?\n[ \t]+-[ \t]+)?["']?[\p{L}\p{N}]/mu.test(config))
      return 'Automatic installation needs a signed Windows build. Use the official release download.';
  } catch {
    return 'Could not read the installed update configuration.';
  }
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
          title: 'BolKe Type update ready',
          body: 'Quit the app to install the downloaded release.',
        }).show(),
      );
    }
    const result = await autoUpdater.checkForUpdates();
    if (!result?.isUpdateAvailable) return 'No newer published version found.';
    await autoUpdater.downloadUpdate();
    return 'Update ready. Quit BolKe Type to install it.';
  })()
    .catch(
      () => 'Could not check or download a release. Check your connection and GitHub release availability.',
    )
    .finally(() => {
      pending = undefined;
    });
  return pending;
}
