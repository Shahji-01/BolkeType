import {
  app,
  BrowserWindow,
  clipboard,
  dialog,
  globalShortcut,
  ipcMain,
  Menu,
  nativeImage,
  Notification,
  session,
  Tray,
  screen,
  powerMonitor,
} from 'electron';
import path from 'node:path';
import fs from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { operations, providerIds, type AppEvent, type Settings } from '../../../packages/shared/contracts';
import { PushShortcut, pushKeys } from './push';
import { ByteWindow } from './byte';
import { Controller } from './controller';
import { LocalService } from './service';
import { Vault } from './vault';
import { testProvider } from './providers';
import { SafeLog } from './logging';

app.setName('GupShup Likho');
if (process.env.GUPSHUP_TEST_DATA) app.setPath('userData', path.resolve(process.env.GUPSHUP_TEST_DATA));
const gotLock = app.requestSingleInstanceLock();
let main: BrowserWindow;
let overlay: BrowserWindow;
let byte: ByteWindow;
let tray: Tray;
let controller: Controller;
let quitting = false;
let push: PushShortcut;
let overlayTimer: ReturnType<typeof setTimeout> | undefined;
function dismissOverlay() {
  if (controller.machine.active) return;
  clearTimeout(overlayTimer);
  overlay.hide();
  controller.discard();
}
function updateEscape() {
  if (quitting) return;
  if (controller.machine.active || (controller.machine.state === 'FAILED' && overlay.isVisible())) {
    if (!globalShortcut.isRegistered('Escape'))
      globalShortcut.register('Escape', () => {
        if (controller.machine.active) controller.cancel();
        else if (overlay.isVisible()) dismissOverlay();
      });
  } else globalShortcut.unregister('Escape');
}
let log: SafeLog;
const service = new LocalService();
const rendererFile = path.join(__dirname, '..', 'dist', 'index.html');
const devUrl = !app.isPackaged ? process.env.GUPSHUP_DEV_URL : undefined;
const trusted = (url: string) =>
  devUrl
    ? url.startsWith(`${devUrl}/`) || url === devUrl
    : url.split('#')[0] === pathToFileURL(rendererFile).href;
const iconPath = path.join(app.getAppPath(), 'assets', 'icon.png');
function show() {
  main.show();
  main.focus();
}
function syncOverlay() {
  if (quitting || !overlay || overlay.isDestroyed()) return;
  if (
    byte?.preferences.visible ||
    main.isFocused() ||
    ['IDLE', 'CANCELLED'].includes(controller.machine.state)
  )
    overlay.hide();
  else overlay.showInactive();
}
let lastSoundState: string | undefined;
function emit(event: AppEvent) {
  byte?.send(event);
  for (const window of [main, overlay])
    if (window && !window.isDestroyed()) window.webContents.send('gupshup:event', event);
  if (event.type === 'state') {
    log?.write('dictation_state', { state: event.snapshot.state, duration: event.snapshot.duration });
    clearTimeout(overlayTimer);
    const state = event.snapshot.state;
    syncOverlay();
    if (!quitting && controller.settings.soundEffects && lastSoundState !== state)
      main.webContents.send('gupshup:event', { type: 'sound', state });
    lastSoundState = state;
    const autoHide =
      state === 'COMPLETED' && controller.settings.insertion !== 'preview' && !event.snapshot.warning;
    if (state === 'FAILED' || autoHide) {
      const session = controller.session;
      overlayTimer = setTimeout(
        () => {
          if (session === controller.session && !overlay.isDestroyed() && !quitting) overlay.hide();
        },
        state === 'FAILED' ? 8000 : 2400,
      );
    }
    updateEscape();
    updateTray();
    if (
      event.snapshot.state === 'COMPLETED' &&
      controller.settings.notifications &&
      !byte.preferences.visible &&
      !main.isVisible()
    )
      new Notification({ title: 'GupShup Likho', body: 'Your dictation is ready.' }).show();
  }
}
function updateTray() {
  if (!tray || !controller) return;
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: 'Open GupShup Likho', click: show },
      {
        label: byte.preferences.visible ? 'Hide Byte' : 'Show Byte',
        click: () => byte.set({ ...byte.preferences, visible: !byte.preferences.visible }),
      },
      {
        label: controller.machine.state === 'RECORDING' ? 'Stop recording' : 'Start recording',
        click: () => void controller.toggle(),
      },
      { label: `Mode: ${controller.settings.mode}`, enabled: false },
      {
        label: 'Settings',
        click: () => {
          show();
          emit({ type: 'navigate', page: 'Settings' });
        },
      },
      { type: 'separator' },
      { label: 'Quit', click: () => app.quit() },
    ]),
  );
}
let shortcutError = '';
let capturingShortcut = false;
function endShortcutCapture() {
  if (!capturingShortcut) return;
  capturingShortcut = false;
  if (!quitting) restoreBindings();
}
function restoreBindings() {
  try {
    shortcutError = registerShortcuts(controller.settings);
  } catch (error) {
    shortcutError = error instanceof Error ? error.message : 'Shortcut registration failed.';
  }
}
function registerShortcuts(settings: Settings, previous?: Settings) {
  const holdKeys = settings.shortcutMode === 'hold' ? pushKeys(settings.shortcut) : undefined;
  const bindings: [string, () => void][] = [
    [settings.shortcut, holdKeys ? () => void push.press(holdKeys) : () => void controller.toggle()],
    [settings.openShortcut, show],
    [
      settings.pasteShortcut,
      () => {
        void controller
          .pasteLast()
          .then((message) => {
            if (message) {
              controller.snapshot.warning = message;
              emit({ type: 'state', snapshot: controller.snapshot });
            }
          })
          .catch(() => show());
      },
    ],
  ];
  if (settings.pushShortcut) {
    const keys = pushKeys(settings.pushShortcut);
    bindings.push([settings.pushShortcut, () => void push.press(keys)]);
  }
  const canonical = (s: string) =>
    s
      .toLowerCase()
      .replace(/commandorcontrol|cmdorctrl|control/g, 'ctrl')
      .split('+')
      .sort()
      .join('+');
  if (
    previous &&
    (new Set(bindings.map(([key]) => canonical(key))).size !== bindings.length ||
      bindings.some(([key]) => key.toLowerCase() === 'escape'))
  )
    throw new Error('Choose distinct shortcuts. Escape is reserved for cancellation.');
  globalShortcut.unregisterAll();
  const old = previous && [
    previous.shortcut,
    previous.openShortcut,
    previous.pasteShortcut,
    previous.pushShortcut,
  ];
  const unavailable: string[] = [];
  for (const [i, [key, callback]] of bindings.entries()) {
    let ok = false;
    try {
      ok =
        key.toLowerCase() !== 'escape' &&
        !globalShortcut.isRegistered(key) &&
        globalShortcut.register(key, callback);
    } catch {
      /* Electron also rejects malformed accelerators. */
    }
    if (!ok) {
      if (old && old[i] !== key) throw new Error('Shortcut unavailable: ' + key);
      unavailable.push(key);
    }
  }
  updateEscape();
  return unavailable.length ? 'Shortcut unavailable: ' + unavailable.join(', ') : '';
}
function createWindow(floating = false) {
  const area = screen.getPrimaryDisplay().workArea;
  const window = new BrowserWindow({
    width: floating ? 440 : 1180,
    height: floating ? 150 : 820,
    minWidth: floating ? 440 : 900,
    minHeight: floating ? 150 : 650,
    ...(floating
      ? {
          x: Math.round(area.x + (area.width - 440) / 2),
          y: area.y + area.height - 175,
          frame: false,
          alwaysOnTop: true,
          skipTaskbar: true,
          resizable: false,
          focusable: true,
        }
      : {}),
    show: false,
    title: 'GupShup Likho',
    icon: iconPath,
    backgroundColor: '#12152c',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
    },
  });
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', (event, url) => {
    if (!trusted(url)) event.preventDefault();
  });
  if (devUrl) void window.loadURL(`${devUrl}/#${floating ? 'overlay' : ''}`);
  else void window.loadFile(rendererFile, { hash: floating ? 'overlay' : '' });
  if (floating) {
    window.on('hide', updateEscape);
    window.on('close', (event) => {
      if (quitting) return;
      event.preventDefault();
      if (controller.machine.active) controller.cancel();
      else dismissOverlay();
    });
  }
  if (!floating) {
    window.on('focus', () => overlay?.hide());
    window.on('blur', endShortcutCapture);
    window.on('hide', endShortcutCapture);
    window.webContents.on('did-start-loading', endShortcutCapture);
    window.webContents.on('render-process-gone', endShortcutCapture);
    window.on('blur', () => {
      if (controller?.machine.active) syncOverlay();
    });
    window.once('ready-to-show', () => window.show());
    window.on('close', (event) => {
      if (!quitting && controller?.settings.trayOnClose) {
        event.preventDefault();
        window.hide();
      } else if (!quitting) {
        event.preventDefault();
        app.quit();
      }
    });
  }
  return window;
}
async function saveExport(value: unknown, filename: string) {
  const result = await dialog.showSaveDialog(main, {
    defaultPath: filename,
    filters: [{ name: 'JSON', extensions: ['json'] }],
  });
  if (!result.canceled && result.filePath) {
    await fs.writeFile(result.filePath, JSON.stringify(value, null, 2), 'utf8');
    return true;
  }
  return false;
}
async function setup() {
  log = new SafeLog(path.join(app.getPath('userData'), 'logs'));
  log.write('application_start');
  const vault = new Vault(path.join(app.getPath('userData'), 'credentials'));
  controller = new Controller(service, vault, emit);
  push = new PushShortcut(controller, service);
  const stopOnLock = () => {
    if (controller.snapshot.hold) controller.cancel();
    push.stop();
  };
  powerMonitor.on('suspend', stopOnLock);
  powerMonitor.on('lock-screen', stopOnLock);
  session.defaultSession.setPermissionRequestHandler((contents, permission, callback, details) =>
    callback(
      contents === main?.webContents &&
        trusted(details.requestingUrl) &&
        permission === 'media' &&
        !('mediaTypes' in details && details.mediaTypes?.includes('video')),
    ),
  );
  session.defaultSession.setPermissionCheckHandler(
    (contents, permission, origin) =>
      contents === main?.webContents &&
      permission === 'media' &&
      (origin === 'file://' || Boolean(devUrl && origin === new URL(devUrl).origin)),
  );
  Menu.setApplicationMenu(null);
  main = createWindow();
  overlay = createWindow(true);
  byte = new ByteWindow(
    controller,
    path.join(__dirname, 'preload.cjs'),
    devUrl ? devUrl + '/#byte' : pathToFileURL(rendererFile).href + '#byte',
    (settings) => {
      show();
      emit({ type: 'navigate', page: settings ? 'Settings' : 'Home' });
    },
    (event) => {
      emit(event);
      if (byte.preferences.visible || controller.machine.active) syncOverlay();
      updateTray();
    },
  );
  tray = new Tray(nativeImage.createFromPath(iconPath));
  tray.setToolTip('GupShup Likho');
  tray.on('double-click', show);
  let initialized = controller.initialize().then(() => {
    log.write('service_ready');
    byte.sync();
    restoreBindings();
    updateTray();
  });
  // Keep initialization failure available to the UI without an unhandled rejection.
  void initialized.catch(() => undefined);
  ipcMain.handle('gupshup:request', async (event, action: string, payload: unknown) => {
    try {
      if (event.sender === byte.window?.webContents) {
        if (
          !event.senderFrame ||
          event.senderFrame !== event.sender.mainFrame ||
          !trusted(event.senderFrame.url)
        )
          throw new Error('Untrusted companion');
        switch (action) {
          case 'byte.ready':
            byte.send({ type: 'state', snapshot: controller.snapshot });
            break;
          case 'byte.menu':
            byte.menu();
            break;
          case 'byte.move': {
            const { dx, dy } = operations['byte.move'].parse(payload);
            byte.move(dx, dy);
            break;
          }
          case 'record.press':
            byte.press();
            break;
          case 'record.release':
            byte.release();
            break;
          case 'window.open':
            show();
            emit({ type: 'navigate', page: 'Home' });
            break;
          default:
            throw new Error('Operation unavailable in Byte.');
        }
        return { ok: true };
      }
      if (
        ![main.webContents.id, overlay.webContents.id].includes(event.sender.id) ||
        !event.senderFrame ||
        event.senderFrame !== event.sender.mainFrame ||
        !trusted(event.senderFrame.url)
      )
        throw new Error('Untrusted sender');
      if (typeof action !== 'string' || !Object.hasOwn(operations, action))
        throw new Error('Unknown operation');
      if (
        event.sender === overlay.webContents &&
        ![
          'record.toggle',
          'record.cancel',
          'record.retry',
          'overlay.dismiss',
          'window.open',
          'clipboard.copy',
          'text.insert',
        ].includes(action)
      )
        throw new Error('Operation unavailable in the overlay.');
      const data = operations[action as keyof typeof operations].parse(payload ?? {});
      if (action === 'overlay.dismiss') {
        if (event.sender !== overlay.webContents) throw new Error('Only the overlay can close itself.');
        dismissOverlay();
        return { ok: true };
      }
      if (action === 'window.open') {
        show();
        return { ok: true, value: true };
      }
      if (action === 'app.quit') {
        app.quit();
        return { ok: true };
      }
      if (action === 'service.restart') {
        if (controller.machine.active)
          throw new Error('Cancel the active dictation before restarting the engine.');
        await service.restart();
        initialized = controller.initialize();
        await initialized;
        restoreBindings();
        log.write('service_restarted');
        return { ok: true, value: true };
      }
      await initialized;
      let value: unknown;
      switch (action) {
        case 'init':
          value = {
            settings: controller.settings,
            snapshot: controller.snapshot,
            history: await service.call('history.list'),
            vocabulary: await service.call('vocabulary.list'),
            health: await service.call('health'),
            usage: await service.call('usage.list'),
            keys: Object.fromEntries(
              await Promise.all(providerIds.map(async (id) => [id, await vault.has(id)])),
            ),
            version: app.getVersion(),
            shortcutError,
            diagnostics: log.recent,
          };
          break;
        case 'shortcut.capture': {
          if (!(data as { active: boolean }).active) endShortcutCapture();
          else {
            if (!main.isFocused() || controller.machine.active)
              throw new Error('Finish dictation and focus this window to change shortcuts.');
            capturingShortcut = true;
            globalShortcut.unregisterAll();
          }
          break;
        }
        case 'settings.save': {
          endShortcutCapture();
          if (controller.machine.active)
            throw new Error('Finish or cancel dictation before changing settings.');
          const next = data as Settings;
          const changed =
            next.shortcutMode !== controller.settings.shortcutMode ||
            next.pushShortcut !== controller.settings.pushShortcut ||
            next.shortcut !== controller.settings.shortcut ||
            next.openShortcut !== controller.settings.openShortcut ||
            next.pasteShortcut !== controller.settings.pasteShortcut;
          try {
            if (changed) shortcutError = registerShortcuts(next, controller.settings);
            await service.call('settings.save', next);
          } catch (error) {
            if (changed) restoreBindings();
            throw error;
          }
          if (!changed && shortcutError) restoreBindings();
          controller.settings = next;
          if (app.isPackaged) app.setLoginItemSettings({ openAtLogin: next.autoStart });
          updateTray();
          value = next;
          break;
        }
        case 'byte.get':
          value = byte.preferences;
          break;
        case 'byte.set':
          byte.set(operations['byte.set'].parse(data));
          value = byte.preferences;
          break;
        case 'byte.menu':
        case 'byte.ready':
        case 'byte.move':
          throw new Error('Companion only');
        case 'record.press':
          controller.press('button');
          break;
        case 'record.release':
          controller.release('button', controller.session);
          break;
        case 'record.toggle':
          await controller.toggle();
          value = true;
          break;
        case 'record.level': {
          const d = data as { session: number; level: number; duration: number };
          if (d.session === controller.session && controller.machine.state === 'RECORDING') {
            byte.send({ type: 'level', level: d.level, duration: d.duration });
            overlay.webContents.send('gupshup:event', {
              type: 'level',
              level: d.level,
              duration: d.duration,
            });
          }
          break;
        }
        case 'record.started':
          controller.started((data as { session: number }).session);
          break;
        case 'record.error': {
          const d = data as { message: string; session: number };
          if (d.session === controller.session) controller.fail(new Error(d.message));
          break;
        }
        case 'record.cancel':
          controller.cancel();
          break;
        case 'record.retry':
          await controller.retry();
          break;
        case 'record.discard':
          controller.discard();
          break;
        case 'dictation.process': {
          const d = data as { audio: ArrayBuffer; duration: number; session: number };
          void controller.process(Buffer.from(d.audio), d.duration, d.session);
          break;
        }
        case 'clipboard.copy':
          await clipboard.writeText((data as { text: string }).text);
          value = true;
          break;
        case 'text.insert':
          value = await controller.insert((data as { text: string }).text);
          break;
        case 'provider.key': {
          const d = data as { provider: (typeof providerIds)[number]; key: string };
          await vault.set(d.provider, d.key);
          value = true;
          break;
        }
        case 'provider.test': {
          const d = data as { provider: (typeof providerIds)[number] };
          if (controller.settings.localOnly && d.provider !== 'ollama')
            throw new Error('Disable local-only mode explicitly before testing cloud providers.');
          value = await testProvider(d.provider, d.provider === 'ollama' ? '' : await vault.get(d.provider));
          break;
        }
        case 'data.export':
          value = await saveExport(await service.call('data.export'), 'gupshup-personal-data.json');
          break;
        case 'vocabulary.export':
          value = await saveExport(await service.call('vocabulary.list'), 'gupshup-vocabulary.json');
          break;
        case 'vocabulary.import': {
          for (const word of (data as { words: unknown[] }).words)
            await service.call('vocabulary.save', word);
          value = true;
          break;
        }
        case 'window.hide':
          main.hide();
          break;
        default:
          value = await service.call(action, data);
      }
      return { ok: true, value };
    } catch (error) {
      log.write('operation_failed');
      return {
        ok: false,
        error:
          error instanceof Error && error.name !== 'ZodError'
            ? error.message
            : 'Invalid request. Check the entered values.',
      };
    }
  });
  app.on('second-instance', show);
}
if (!gotLock) app.quit();
else
  void app
    .whenReady()
    .then(setup)
    .catch((error) => {
      dialog.showErrorBox('GupShup Likho could not start', String(error));
      app.quit();
    });
app.on('window-all-closed', () => {
  if (quitting) app.quit();
});
app.on('before-quit', (event) => {
  if (quitting) return;
  event.preventDefault();
  quitting = true;
  clearTimeout(overlayTimer);
  byte?.dispose();
  push?.stop();
  controller?.cancel();
  globalShortcut.unregisterAll();
  tray?.destroy();
  log?.write('application_exit');
  void service.stop().finally(() => app.exit(0));
});
