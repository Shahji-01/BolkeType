import { releaseNotice } from './release-notice';
import { app, Notification, shell } from 'electron';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

let pending: Promise<string> | undefined;
let started = false;
let shown = '';
async function preview() {
  const response = await fetch('https://api.github.com/repos/Shahji-01/BolkeType/releases?per_page=30', {
    redirect: 'error',
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw Error();
  const item = releaseNotice(app.getVersion(), await response.json());
  if (!item) return 'No newer eligible release found.';
  if (item.tag !== shown && Notification.isSupported()) {
    const notice = new Notification({ title: 'BolKe Type ' + item.tag + ' available', body: item.notes });
    notice.on('click', () => void shell.openExternal(item.url).catch(() => {}));
    notice.show();
    shown = item.tag;
  }
  return item.tag + ' · ' + item.notes + ' · Review on GitHub at ' + item.url;
}
export async function checkUpdates() {
  if (!app.isPackaged || process.env.GUPSHUP_TEST_DATA)
    return 'Updates require an installed Windows release.';
  // Only a signed distribution has a publisher identity for electron-updater
  // to compare against the downloaded Windows executable.
  try {
    const file = path.join(process.resourcesPath, 'app-update.yml');
    const config = existsSync(file) ? readFileSync(file, 'utf8') : '';
    if (!/^publisherName:[ \t]*(?:\r?\n[ \t]+-[ \t]+)?["']?[\p{L}\p{N}]/mu.test(config))
      return (pending ??= preview()
        .catch(() => 'Could not check GitHub releases. Try again later.')
        .finally(() => {
          pending = undefined;
        }));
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
    const tag = 'v' + result.updateInfo.version;
    if (/^v\d+\.\d+\.\d+$/.test(tag) && Notification.isSupported()) {
      const notice = new Notification({
        title: 'Downloading BolKe Type ' + tag,
        body: 'Click to read the release notes on GitHub.',
      });
      notice.on(
        'click',
        () =>
          void shell
            .openExternal('https://github.com/Shahji-01/BolkeType/releases/tag/' + tag)
            .catch(() => {}),
      );
      notice.show();
    }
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
