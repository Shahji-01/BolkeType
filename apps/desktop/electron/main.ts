import { checkoutStatus, contactURL, paymentTarget } from '../../../packages/shared/support';
import { searchNotes } from './search';
import { SpeechStream, voiceEdit } from '../../../packages/shared/flow';
import {
  beginCheckpoint,
  checkpoint,
  clearRecovery,
  finishCheckpoint,
  listRecovery,
  recover,
} from './recovery';
import { stopPhrase } from './plan';
import { voiceStyle, type Style } from '../../../packages/shared/studio';
import { library } from './library';
import { readSelection } from './selection';
import { describeScreen } from './tasks';
import os from 'node:os';
import { existsSync, mkdirSync } from 'node:fs';
import { Speaker, voices } from './speaker';
import { installedApps } from './tasks';
import { reportUsage } from './usage';
import { checkUpdates } from './updates';
import { Assistant } from './assistant';
import {
  app,
  shell,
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
import {
  operations,
  providerIds,
  type AppEvent,
  type Settings,
  type Health,
} from '../../../packages/shared/contracts';
import { endsConversation } from '../../../packages/shared/handsFree';
import { PushShortcut, pushKeys } from './push';
import { ByteWindow } from './byte';
import { Controller } from './controller';
import { LocalService } from './service';
import { Vault } from './vault';
import { testProvider } from './providers';
import { SafeLog } from './logging';

app.setName('BolKe Type');
if (process.env.GUPSHUP_TEST_DATA) app.setPath('userData', path.resolve(process.env.GUPSHUP_TEST_DATA));
else if (process.argv.includes('--portable')) {
  const dir = path.join(path.dirname(process.execPath), 'GupShupData');
  mkdirSync(dir, { recursive: true });
  app.setPath('userData', dir);
} else {
  // Existing installations keep their local models, transcripts and preferences in place.
  const previous = path.join(app.getPath('appData'), 'GupShup Likho');
  if (existsSync(previous)) app.setPath('userData', previous);
}
const gotLock = app.requestSingleInstanceLock();
let main: BrowserWindow;
let overlay: BrowserWindow;
let byte: ByteWindow;
let tray: Tray;
let controller: Controller;
let assistant: Assistant;
let selection: { pid: number; handle: number; text: string; expires: number } | undefined;
let focusTimer: ReturnType<typeof setTimeout> | undefined;
let focusUntil = 0;
let musicUntil = 0;
let musicTimer: ReturnType<typeof setTimeout> | undefined;
let previewing = false;
let streaming = new SpeechStream();
function storeAudio(session: number, audio: ArrayBuffer) {
  if (
    !locked &&
    session === controller.session &&
    !controller.settings.studio.privateSession &&
    controller.settings.studio.recover &&
    !controller.snapshot.assistant &&
    controller.settings.speechProvider === 'local' &&
    ['RECORDING', 'STOPPING'].includes(controller.machine.state)
  ) {
    try {
      checkpoint(audio);
    } catch {
      controller.snapshot.warning = 'Recording recovery failed. Check disk space and Windows encryption.';
    }
  }
}
function look() {
  const { skin, motion, accessory } = controller.settings.studio;
  byte.send({
    type: 'studio.look',
    skin,
    motion,
    accessory:
      focusUntil > Date.now()
        ? 'Glasses'
        : musicUntil > Date.now() && accessory === 'Auto'
          ? 'Headphones'
          : accessory,
  });
}
function openStudio(text: string, message: string, preview?: string) {
  show();
  main.webContents.send('gupshup:event', { type: 'studio.open', text, message, preview });
}
async function rewriteSelection(style?: Style, pid?: number, signal?: AbortSignal, command?: string) {
  if (
    locked ||
    (!style && controller.machine.active) ||
    assistant.busy ||
    controller.settings.bytePermission === 'restricted'
  )
    return;
  selection = undefined;
  const target = await service.call<{ pid: number; handle: number; terminal?: boolean }>('native.capture');
  if (
    (style && (!pid || pid !== target.pid)) ||
    !target.handle ||
    target.pid === process.pid ||
    target.terminal
  )
    return openStudio('', 'Select text in a supported editor first.');
  const ok = await dialog.showMessageBox({
    message: 'Read selected text for local editing?',
    detail: 'Byte will read up to 10,000 characters. Review the result before replacing your selection.',
    buttons: ['Cancel', 'Read selection'],
    defaultId: 0,
    cancelId: 0,
  });
  if (ok.response !== 1 || locked || signal?.aborted) return;
  const text = await readSelection(target.pid, AbortSignal.timeout(6500));
  if (locked) return;
  if (signal?.aborted) return;
  const preview =
    command && text
      ? voiceEdit(text, command)
      : style && text
        ? await controller.transform(text, style)
        : undefined;
  if (command && !preview)
    throw Error('Select a longer passage. Voice editing cannot clear the entire selection.');
  if (locked || signal?.aborted) return;
  if (text) selection = { ...target, text, expires: Date.now() + 120000 };
  openStudio(
    text,
    text
      ? 'Review your rewrite. The selection expires after two minutes.'
      : 'No accessible selection. Paste the text here.',
    preview,
  );
}
let speaking = false;
let locked = false,
  conversationEpoch = 0,
  wakeBusy = false,
  spokenPrefix = '',
  streamMuted = false;
function partial(text: string) {
  if (quitting || locked) return;
  main.webContents.send('gupshup:event', { type: 'assistant.partial', text });
  if (/^[1-5]\. /.test(text)) return;
  if (!text || streamMuted || spokenPrefix || !controller.settings.byteSpeak) return;
  const sentence = text.match(/^.{16,360}?[.!?।](?=\s)/s)?.[0];
  if (sentence) {
    spokenPrefix = sentence;
    speaker.enqueue(sentence, controller.settings);
  }
}
const speaker = new Speaker(
  (active) => {
    speaking = active;
    if (!quitting) {
      main.webContents.send('gupshup:event', { type: 'assistant.speaking', active });
      if (!active) {
        byte.send({ type: 'assistant.speaking', active });
        byte.finishCaption();
      }
      updateEscape();
    }
  },
  (duration, text, levels) => {
    byte.send({ type: 'assistant.speaking', active: true, levels });
    if (byte.preferences.visible && !byte.matchesCaption(text)) byte.showCaption(text, true);
    byte.startCaption(duration);
    updateEscape();
  },
);
function stopSpeech() {
  streamMuted = !!assistant?.busy;
  spokenPrefix = '';
  byte?.clearCaption();
  speaker.stop();
}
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
  if (
    speaking ||
    byte?.showingCaption ||
    controller.machine.active ||
    (controller.machine.state === 'FAILED' && overlay.isVisible())
  ) {
    if (!globalShortcut.isRegistered('Escape'))
      globalShortcut.register('Escape', () => {
        if (controller.machine.active) {
          controller.cancel();
          stopSpeech();
        } else if (speaking || byte?.showingCaption) stopSpeech();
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
  if (main.isMinimized()) main.restore();
  main.show();
  main.focus();
}
function syncOverlay() {
  if (quitting || !overlay || overlay.isDestroyed()) return;
  if (
    (controller.snapshot.assistant && controller.snapshot.state === 'COMPLETED') ||
    controller.settings.studio.invisible ||
    byte?.preferences.visible ||
    main.isFocused() ||
    ['IDLE', 'CANCELLED'].includes(controller.machine.state)
  )
    overlay.hide();
  else overlay.showInactive();
}
let lastSoundState: string | undefined;
function emit(event: AppEvent) {
  if (event.type === 'history.saved') {
    if (main && !main.isDestroyed()) main.webContents.send('gupshup:event', event);
    return;
  }
  if (
    event.type === 'record:start' &&
    event.settings.studio.dodge &&
    controller.caret &&
    controller.snapshot.hold !== 'byte'
  )
    byte?.avoid(screen.screenToDipPoint(controller.caret));
  if (
    event.type === 'live' &&
    byte?.preferences.visible &&
    controller.settings.studio.bytePreview &&
    !controller.settings.studio.privateSession &&
    event.text.trim()
  )
    byte.live(event.text);
  byte?.send(event);
  for (const window of [main, overlay])
    if (window && !window.isDestroyed()) window.webContents.send('gupshup:event', event);
  if (
    event.type === 'record:start' &&
    event.settings.studio.ghost &&
    controller.caret &&
    !overlay.isDestroyed()
  ) {
    const p = screen.screenToDipPoint(controller.caret),
      a = screen.getDisplayNearestPoint(p).workArea;
    overlay.setPosition(
      Math.max(a.x, Math.min(p.x, a.x + a.width - 440)),
      Math.max(a.y, p.y + 165 > a.y + a.height ? p.y - 160 : p.y + 10),
    );
  }
  if (event.type === 'state') {
    log?.write('dictation_state', { state: event.snapshot.state, duration: event.snapshot.duration });
    clearTimeout(overlayTimer);
    const state = event.snapshot.state;
    if (state === 'CANCELLED' || state === 'COMPLETED' || state === 'IDLE') {
      try {
        finishCheckpoint();
      } catch {
        log?.write('recovery_cleanup_failed');
      }
    }
    if (state === 'INITIALIZING') {
      endHandsFree();
      beginCheckpoint();
      streaming = new SpeechStream();
      if (
        (controller.settings.studio.nearCursor || controller.settings.studio.ghost) &&
        !overlay.isDestroyed()
      ) {
        const p = screen.getCursorScreenPoint(),
          a = screen.getDisplayNearestPoint(p).workArea;
        overlay.setPosition(
          Math.max(a.x, Math.min(p.x - 220, a.x + a.width - 440)),
          Math.max(a.y, Math.min(p.y + 24, a.y + a.height - 150)),
        );
      } else if (!overlay.isDestroyed()) {
        const a = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;
        overlay.setPosition(Math.round(a.x + (a.width - 440) / 2), a.y + a.height - 175);
      }
      stopSpeech();
      if (event.snapshot.assistant) speaker.prepare(controller.settings);
      streamMuted = false;
    }
    if (state === 'FAILED' || state === 'CANCELLED') {
      stopSpeech();
      partial('');
    }
    if (event.snapshot.assistant && state === 'FAILED') {
      show();
      emit({ type: 'navigate', page: 'Byte' });
    }
    if (!overlay.isDestroyed()) {
      const compact = state === 'RECORDING';
      const old = overlay.getBounds();
      const width = compact ? 392 : 440,
        height = compact ? 64 : 150;
      if (old.height !== height || old.width !== width) {
        const area = screen.getDisplayMatching(old).workArea;
        const x = Math.max(
          area.x,
          Math.min(area.x + area.width - width, Math.round(old.x + (old.width - width) / 2)),
        );
        const y = Math.max(
          area.y,
          Math.min(
            area.y + area.height - height,
            old.y +
              (controller.settings.studio.ghost || controller.settings.studio.nearCursor
                ? 0
                : old.height - height),
          ),
        );
        overlay.setBounds({ x, y, width, height });
      }
    }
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
        state === 'FAILED' ? 8000 : 1050,
      );
    }
    updateEscape();
    updateTray();
    if (
      event.snapshot.state === 'COMPLETED' &&
      !event.snapshot.assistant &&
      controller.settings.notifications &&
      !byte.preferences.visible &&
      !main.isVisible()
    )
      new Notification({ title: 'BolKe Type', body: 'Your dictation is ready.' }).show();
  }
}
let handsFreeSession = 0;
function publishConversation() {
  if (!quitting && !main.isDestroyed() && !main.webContents.isDestroyed())
    main.webContents.send('gupshup:event', { type: 'assistant.conversation', session: handsFreeSession });
  if (!quitting && tray && !tray.isDestroyed()) {
    const icon = nativeImage.createFromPath(iconPath).resize({ width: 32, height: 32 });
    if (handsFreeSession) {
      const pixels = icon.toBitmap();
      for (let y = 0; y < 32; y++)
        for (let x = 0; x < 32; x++) {
          const distance = Math.hypot(x - 23, y - 9);
          if (distance <= 9) pixels.writeUInt32LE(distance <= 7 ? 0xffff4757 : 0xffffffff, (y * 32 + x) * 4);
        }
      tray.setImage(nativeImage.createFromBitmap(pixels, { width: 32, height: 32 }));
    } else tray.setImage(icon);
    tray.setToolTip(handsFreeSession ? 'BolKe Type · Hands-free active · Right-click to stop' : 'BolKe Type');
    updateTray();
  }
}
function endHandsFree() {
  if (!handsFreeSession) return;
  handsFreeSession = 0;
  conversationEpoch++;
  assistant.endConversation();
  stopSpeech();
  publishConversation();
}
function toggleHandsFree() {
  if (handsFreeSession) {
    endHandsFree();
    return 0;
  }
  const s = controller.settings;
  if (locked || quitting || capturingShortcut || controller.machine.active || assistant.busy) return 0;
  if (!s.backgroundConversation || !s.localOnly || !s.byteOllamaModel || s.speechProvider !== 'local') {
    show();
    emit({ type: 'navigate', page: 'Byte' });
    if (!s.localOnly || !s.byteOllamaModel || s.speechProvider !== 'local' || !main.isFocused()) return 0;
  }
  handsFreeSession = ++conversationEpoch;
  publishConversation();
  return handsFreeSession;
}
function updateTray() {
  if (!tray || !controller) return;
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: 'Open BolKe Type', click: show },
      {
        label: handsFreeSession ? 'Stop hands-free conversation' : 'Start hands-free conversation',
        click: () => {
          toggleHandsFree();
        },
      },
      {
        label: (byte.preferences.visible ? 'Hide ' : 'Show ') + byte.preferences.companion,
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
  if (settings.handsFreeShortcut) {
    let lastPress = 0;
    bindings.push([
      settings.handsFreeShortcut,
      () => {
        const now = Date.now();
        if (now - lastPress > 650) toggleHandsFree();
        lastPress = now;
      },
    ]);
  }
  if (settings.rewriteShortcut)
    bindings.push([
      settings.rewriteShortcut,
      () => void rewriteSelection().catch(() => openStudio('', 'Could not read the selection.')),
    ]);
  if (settings.centerShortcut)
    bindings.push([
      settings.centerShortcut,
      () => {
        if (!locked) {
          show();
          emit({ type: 'palette' });
        }
      },
    ]);
  if (settings.undoShortcut)
    bindings.push([
      settings.undoShortcut,
      () => void controller.undo().catch((e) => new Notification({ title: 'Undo', body: e.message }).show()),
    ]);
  if (settings.pushShortcut) {
    const keys = pushKeys(settings.pushShortcut);
    bindings.push([settings.pushShortcut, () => void push.press(keys)]);
  }
  for (const [key, mode] of [
    [settings.chatShortcut, 'chat'],
    [settings.actionShortcut, 'actions'],
  ] as const) {
    if (!key) continue;
    const keys = pushKeys(key);
    bindings.push([
      key,
      () => {
        if (capturingShortcut || locked) return;
        if (
          assistant.busy &&
          (speaking || (controller.snapshot.assistant && controller.machine.state === 'ENHANCING'))
        ) {
          assistant.cancel();
          if (controller.machine.active) controller.cancel();
          stopSpeech();
          partial('');
        } else if (assistant.busy) return;
        void push.press(keys, mode);
      },
    ]);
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
    previous.handsFreeShortcut,
    previous.undoShortcut,
    previous.centerShortcut,
    previous.rewriteShortcut,
    previous.pasteShortcut,
    previous.pushShortcut,
    previous.chatShortcut,
    previous.actionShortcut,
  ];
  const unavailable: string[] = [];
  for (const [key, callback] of bindings) {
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
      if (old && !old.includes(key)) throw new Error('Shortcut unavailable: ' + key);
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
    minWidth: floating ? 392 : 900,
    minHeight: floating ? 64 : 650,
    ...(floating
      ? {
          x: Math.round(area.x + (area.width - 440) / 2),
          y: area.y + area.height - 175,
          frame: false,
          transparent: true,
          alwaysOnTop: true,
          skipTaskbar: true,
          resizable: false,
          focusable: true,
        }
      : {}),
    show: false,
    title: 'BolKe Type',
    icon: iconPath,
    backgroundColor: floating ? '#00000000' : '#12152c',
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
    // Chromium reports the document as visible even in the tray when throttling
    // is disabled for audio capture. Tell the renderer the native window state.
    const visibility = (visible: boolean) => {
      if (!quitting && !window.webContents.isDestroyed())
        window.webContents.send('gupshup:event', { type: 'window.visibility', visible });
    };
    window.on('hide', () => visibility(false));
    window.on('minimize', () => visibility(false));
    window.on('show', () => visibility(!window.isMinimized()));
    window.on('restore', () => visibility(window.isVisible()));
    window.webContents.on('did-finish-load', () => visibility(window.isVisible() && !window.isMinimized()));
    window.on('focus', () => overlay?.hide());
    const stopForegroundChat = () => {
      if (handsFreeSession && !controller.settings.backgroundConversation) endHandsFree();
    };
    window.on('blur', stopForegroundChat);
    window.on('hide', stopForegroundChat);
    window.on('minimize', stopForegroundChat);
    window.webContents.on('did-start-loading', endHandsFree);
    window.on('blur', endShortcutCapture);
    window.on('hide', endShortcutCapture);
    window.webContents.on('did-start-loading', endShortcutCapture);
    let lastCrash = 0;
    window.webContents.on('render-process-gone', () => {
      endShortcutCapture();
      if (quitting || window.isDestroyed()) return;
      endHandsFree();
      conversationEpoch++;
      assistant?.cancel();
      stopSpeech();
      push?.stop();
      // Detach any encrypted checkpoint before cancellation cleans up this session.
      beginCheckpoint();
      if (controller?.machine.active) controller.cancel();
      log.write('renderer_interrupted');
      if (Date.now() - lastCrash < 30000) {
        new Notification({
          title: 'BolKe Type paused',
          body: 'Quit and reopen the app to recover interrupted recordings in Studio.',
        }).show();
        return;
      }
      lastCrash = Date.now();
      setTimeout(() => {
        if (!quitting && !window.isDestroyed()) window.reload();
      }, 400);
    });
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
  try {
    listRecovery();
  } catch {
    log.write('recovery_cleanup_failed');
  }
  const vault = new Vault(path.join(app.getPath('userData'), 'credentials'));
  controller = new Controller(service, vault, emit, (mode, text, signal, pid) => {
    if (
      mode === 'actions' &&
      controller.settings.bytePermission !== 'restricted' &&
      /^undo (that|last insertion|last dictation)[.!?।]*$/i.test(text)
    )
      return controller.undo(signal);
    if (
      mode === 'actions' &&
      controller.settings.bytePermission !== 'restricted' &&
      /^(?:(?:delete|erase|remove) (?:the )?last (?:sentence|word|line|paragraph)[.!?।]*$|(?:change|replace) .+ (?:to|with) .+)/i.test(
        text,
      )
    )
      return rewriteSelection('Original', pid, signal, text);
    const style = voiceStyle(text);
    if (style && controller.settings.bytePermission !== 'restricted')
      return rewriteSelection(style, pid, signal);
    return assistant.run(mode, text, signal, pid);
  });
  controller.onBattery = () => powerMonitor.isOnBatteryPower();
  assistant = new Assistant(
    controller,
    (reply, focus) => {
      if (quitting) return;
      if (reply.answer.includes('Media key sent:')) {
        clearTimeout(musicTimer);
        musicUntil = Date.now() + 8000;
        look();
        musicTimer = setTimeout(look, 8100);
      }
      const bubble = byte.preferences.visible && !reply.draft;
      if (focus && !bubble) {
        show();
        emit({ type: 'navigate', page: 'Byte' });
      }
      main.webContents.send('gupshup:event', { type: 'assistant.reply', reply });
      if (!controller.machine.active || controller.snapshot.assistant) {
        const continuation = spokenPrefix && reply.answer.startsWith(spokenPrefix);
        const remaining = continuation ? reply.answer.slice(spokenPrefix.length, 1400).trim() : reply.answer;
        spokenPrefix = '';
        if (streamMuted) {
          streamMuted = false;
          return;
        }
        if (!continuation) {
          byte.clearCaption();
          speaker.stop();
        }
        if (bubble && !continuation) {
          byte.showCaption(reply.answer, controller.settings.byteSpeak);
          updateEscape();
        }
        if (remaining) speaker.enqueue(remaining, controller.settings);
        const mood = /thank|love|शुक्रिया|धन्यवाद/i.test(reply.question)
          ? 'heart'
          : /hello|namaste|hey/i.test(reply.question)
            ? 'wink'
            : 'landed';
        byte.send({ type: 'assistant.reaction', mood });
      }
    },
    partial,
  );
  push = new PushShortcut(controller, service);
  const stopOnLock = () => {
    endHandsFree();
    conversationEpoch++;
    locked = true;
    selection = undefined;
    main.webContents.send('gupshup:event', { type: 'assistant.lock', locked });
    assistant.cancel();
    assistant.forgetContext();
    speaker.dispose();
    main.webContents.send('gupshup:event', { type: 'assistant.partial', text: '' });
    stopSpeech();
    if (controller.machine.active) controller.cancel();
    push.stop();
  };
  powerMonitor.on('suspend', stopOnLock);
  powerMonitor.on('lock-screen', stopOnLock);
  powerMonitor.on('unlock-screen', () => {
    locked = false;
    main.webContents.send('gupshup:event', { type: 'assistant.lock', locked });
  });
  powerMonitor.on('resume', () => {
    if (powerMonitor.getSystemIdleState(1) !== 'locked') {
      locked = false;
      main.webContents.send('gupshup:event', { type: 'assistant.lock', locked });
    }
  });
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
      if (settings === 'palette') {
        emit({ type: 'palette' });
        return;
      }
      if (settings === 'studio') {
        emit({ type: 'navigate', page: 'Studio' });
        return;
      }
      emit({ type: 'navigate', page: settings === 'assistant' ? 'Byte' : settings ? 'Settings' : 'Home' });
    },
    (event) => {
      emit(event);
      if (byte.preferences.visible || controller.machine.active) syncOverlay();
      updateTray();
    },
    updateEscape,
  );
  tray = new Tray(nativeImage.createFromPath(iconPath));
  tray.setToolTip('BolKe Type');
  tray.on('double-click', show);
  const initializeEngine = async () => {
    try {
      await controller.initialize();
    } catch (error) {
      if (quitting || !/exit|timed out|fetch failed/i.test(String(error))) throw error;
      log.write('engine_start_retry');
      await service.restart();
      await controller.initialize();
    }
  };
  let preparingModel = '';
  let initialized = initializeEngine().then(() => {
    log.write('service_ready');
    controller.warm();
    setInterval(() => {
      if (
        !quitting &&
        controller.settings.studio.idleUnload &&
        service.speechIdleMs >= 600000 &&
        !controller.machine.active &&
        !wakeBusy &&
        !assistant.busy &&
        !speaking
      ) {
        void service.call('model.unload').catch(() => log.write('idle_unload_failed'));
      }
    }, 30000).unref();
    const backgroundChecks = () => {
      reportUsage(controller.settings);
      if (controller.settings.autoUpdate) void checkUpdates();
    };
    backgroundChecks();
    setInterval(backgroundChecks, 12 * 3600000).unref();
    byte.sync();
    restoreBindings();
    updateTray();
  });
  // Keep initialization failure available to the UI without an unhandled rejection.
  void initialized.catch(() => undefined);
  ipcMain.handle('gupshup:request', async (event, action: string, payload: unknown) => {
    try {
      if (event.sender === byte.bubble?.webContents) {
        if (
          action !== 'caption.ready' ||
          event.senderFrame !== event.sender.mainFrame ||
          !trusted(event.sender.mainFrame.url)
        )
          throw Error('Unavailable in caption');
        byte.captionReady();
        return { ok: true };
      }
      if (event.sender === byte.window?.webContents) {
        if (
          !event.senderFrame ||
          event.senderFrame !== event.sender.mainFrame ||
          !trusted(event.senderFrame.url)
        )
          throw new Error('Untrusted companion');
        switch (action) {
          case 'byte.ready':
            look();
            byte.send({ type: 'byte.preferences', value: byte.preferences });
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
        controller.warm();
        byte.sync();
        updateTray();
        restoreBindings();
        log.write('service_restarted');
        return { ok: true, value: true };
      }
      await initialized;
      let value: unknown;
      switch (action) {
        case 'studio.transform': {
          const d = operations['studio.transform'].parse(data);
          value = await controller.transform(d.text, d.style);
          break;
        }
        case 'studio.accept': {
          const target = selection;
          if (!target || target.expires < Date.now() || locked || controller.machine.active)
            throw Error('Selection unavailable. Copy the result instead.');
          const { text } = operations['studio.accept'].parse(data);
          main.minimize();
          try {
            let verified = false,
              matched = false;
            const deadline = Date.now() + 3500;
            while (Date.now() < deadline && !locked && selection === target && !controller.machine.active) {
              await new Promise((resolve) => setTimeout(resolve, 120));
              const current = await service.call<{ pid: number; handle: number }>('native.capture');
              if (current.handle !== target.handle || current.pid !== target.pid) continue;
              matched = true;
              const selected = await readSelection(target.pid, AbortSignal.timeout(3500));
              if (selected && selected !== target.text) break;
              if (selected === target.text) {
                verified = true;
                break;
              }
            }
            if (!verified || locked || selection !== target || controller.machine.active)
              throw Error(
                matched
                  ? 'The selection is no longer readable. Copy the preview instead.'
                  : 'The destination did not regain focus. Nothing replaced.',
              );
            const warning = await controller.insert(text, target, false, target.text);
            if (warning) throw Error(warning);
            selection = undefined;
          } catch (e) {
            main.restore();
            show();
            throw e;
          }
          break;
        }
        case 'studio.checkpoint': {
          const d = operations['studio.checkpoint'].parse(data);
          storeAudio(d.session, d.audio);
          break;
        }
        case 'studio.recover': {
          const d = operations['studio.recover'].parse(data);
          const s = controller.settings;
          if (locked || controller.machine.active || !s.studio.recover)
            throw Error('Recovery unavailable during recording or while disabled.');
          if (d.action === 'list') value = listRecovery();
          else if (!d.id) throw Error('Choose a recording.');
          else if (d.action === 'delete') {
            clearRecovery(d.id);
            value = listRecovery();
          } else {
            const result = await service.call<{ text: string }>('transcribe', {
              audio: recover(d.id),
              options: {
                localModel: s.localModel,
                device: s.device,
                language: s.studio.codeSwitch ? 'auto' : s.studio.region || s.language,
                byteInput:
                  s.studio.mixed && !s.studio.codeSwitch && !s.studio.region ? 'hinglish' : undefined,
                beamSize: 2,
                vad: true,
              },
            });
            if (locked || !controller.settings.studio.recover) throw Error('Recovery stopped.');
            if (!result.text.trim()) throw Error('No speech detected.');
            value = result.text;
          }
          break;
        }
        case 'studio.phrase': {
          const { session, audio, offset } = operations['studio.phrase'].parse(data);
          if (!locked) value = await controller.phrase(session, Buffer.from(audio), offset);
          break;
        }
        case 'studio.live': {
          const d = operations['studio.live'].parse(data);
          const s = controller.settings;
          if (
            locked ||
            previewing ||
            !s.studio.live ||
            s.speechProvider !== 'local' ||
            controller.snapshot.assistant ||
            d.session !== controller.session ||
            controller.machine.state !== 'RECORDING'
          )
            break;
          previewing = true;
          try {
            if (s.studio.fast) {
              await controller.stream(d.session, Buffer.from(d.audio), d.seconds);
              break;
            }
            const lang = s.modeConfigs[s.mode].language;
            const result = await service.call<{ text: string; timeline: { word: string; end: number }[] }>(
              'preview',
              {
                audio: Buffer.from(d.audio).toString('base64'),
                options: {
                  localModel: s.localModel,
                  device: s.device,
                  language: s.studio.codeSwitch
                    ? 'auto'
                    : s.studio.region || (lang === 'auto' ? s.language : lang),
                  quick: true,
                  stream: d.seconds >= 9,
                  byteInput:
                    s.studio.mixed && !s.studio.codeSwitch && !s.studio.region ? 'hinglish' : undefined,
                  terms: (s.studio.privateSession ? '' : s.studio.terms)
                    .split(/[,\n]/)
                    .map((t) => t.trim())
                    .filter(Boolean),
                  beamSize: 1,
                  vad: s.vad,
                },
              },
            );
            if (d.session === controller.session && controller.machine.state === 'RECORDING')
              emit({
                type: 'live',
                text: streaming.append(
                  Math.max(0, d.seconds - (d.audio.byteLength - 44) / 32000),
                  d.seconds,
                  result.timeline ?? [],
                  result.text,
                ),
              });
          } finally {
            previewing = false;
          }
          break;
        }
        case 'studio.meeting': {
          if (locked) throw Error('Session locked.');
          const s = controller.settings;
          const { audio, translate } = operations['studio.meeting'].parse(data);
          value = await service.call('transcribe', {
            audio: Buffer.from(audio).toString('base64'),
            options: {
              localModel: s.localModel,
              device: s.device,
              language: translate ? 'auto' : s.language,
              translate,
              beamSize: 2,
              vad: true,
            },
          });
          break;
        }
        case 'studio.records':
          value = library(operations['studio.records'].parse(data));
          break;
        case 'studio.memory':
          if (assistant.busy) throw Error('Finish the current request first.');
          value = assistant.managePreferences(operations['studio.memory'].parse(data));
          break;
        case 'studio.export':
          value = await saveExport(operations['studio.export'].parse(data).text, 'byte-note.json');
          break;
        case 'studio.revise': {
          if (locked || controller.machine.active)
            throw Error('Finish recording and unlock the desktop first.');
          const d = operations['studio.revise'].parse(data);
          value = await controller.revise(
            d.text,
            d.request,
            AbortSignal.timeout(controller.settings.timeoutSeconds * 1000),
          );
          break;
        }
        case 'studio.sample': {
          if (locked || controller.machine.active) throw Error('Finish dictation before testing your voice.');
          const d = operations['studio.sample'].parse(data);
          const started = Date.now();
          const result = await service.call<{ text: string }>('transcribe', {
            audio: Buffer.from(d.audio).toString('base64'),
            options: {
              localModel: d.model,
              device: d.device,
              language: d.language,
              quick: true,
              beamSize: 1,
              vad: true,
            },
          });
          if (locked) throw Error('Session locked.');
          value = { text: result.text, ms: Date.now() - started };
          break;
        }
        case 'studio.hardware':
          value = {
            ...controller.metrics,
            battery: powerMonitor.isOnBatteryPower(),
            ram: Math.round(os.totalmem() / 1073741824),
            cores: os.cpus().length,
            focusUntil,
          };
          break;
        case 'studio.focus': {
          const { minutes } = operations['studio.focus'].parse(data);
          clearTimeout(focusTimer);
          focusUntil = minutes ? Date.now() + 60000 * minutes : 0;
          if (minutes)
            focusTimer = setTimeout(() => {
              focusUntil = 0;
              look();
              new Notification({ title: 'Focus session complete', body: 'Time for a break.' }).show();
            }, 60000 * minutes);
          look();
          value = focusUntil;
          break;
        }
        case 'studio.vision': {
          if (locked || controller.settings.bytePermission === 'restricted')
            throw Error('Screen access is restricted.');
          const { task, images } = operations['studio.vision'].parse(data);
          const wasVisible = main.isVisible();
          try {
            value = await describeScreen(
              controller,
              async (message, detail, button) => {
                const ok =
                  (
                    await dialog.showMessageBox({
                      message,
                      detail,
                      buttons: ['Cancel', button || 'Allow'],
                      defaultId: 0,
                      cancelId: 0,
                    })
                  ).response === 1 && !locked;
                if (ok && !images.length && wasVisible) {
                  main.hide();
                  await new Promise((r) => setTimeout(r, 350));
                }
                return ok && !locked;
              },
              AbortSignal.timeout(120000),
              undefined,
              task,
              images,
            );
          } finally {
            if (!images.length && wasVisible && !locked && !quitting) show();
          }
          break;
        }
        case 'updates.check':
          value = await checkUpdates();
          break;
        case 'assistant.apps':
          value = (await installedApps(AbortSignal.timeout(15000))).map((a) => a.Name);
          break;
        case 'support.contact':
          if (locked) throw Error('Unlock your device first.');
          await shell.openExternal(contactURL(operations['support.contact'].parse(data)));
          break;
        case 'support.payment': {
          const { amount, token } = operations['support.payment'].parse(data);
          const target = paymentTarget(amount, undefined, token);
          if (locked || target?.kind !== 'web') throw Error('Payment page unavailable.');
          await shell.openExternal(target.url);
          break;
        }
        case 'support.status': {
          const { token } = operations['support.status'].parse(data);
          const result = await fetch(checkoutStatus(token), {
            redirect: 'error',
            signal: AbortSignal.timeout(4000),
          });
          if (!result.ok) throw Error('Payment status unavailable.');
          value = await result.json();
          break;
        }
        case 'studio.search':
          if (locked) throw Error('Session locked.');
          value = await searchNotes(operations['studio.search'].parse(data).query);
          break;
        case 'studio.read': {
          const { text } = operations['studio.read'].parse(data);
          if (locked || assistant.busy || controller.machine.active)
            throw Error('Finish recording or unlock your device first.');
          stopSpeech();
          speaker.enqueue(text, { ...controller.settings, byteSpeak: true });
          break;
        }
        case 'assistant.toggleConversation':
          value = toggleHandsFree();
          break;
        case 'assistant.endConversation': {
          const { session } = operations['assistant.endConversation'].parse(data);
          if (!session || session === handsFreeSession) endHandsFree();
          break;
        }
        case 'assistant.listen': {
          const epoch = conversationEpoch;
          const s = controller.settings;
          const {
            audio,
            session,
            conversation = false,
            interrupt = false,
          } = operations['assistant.listen'].parse(data);
          const idle = () =>
            !locked &&
            !quitting &&
            (interrupt ? s.byteInterrupt && speaking : !speaking) &&
            !assistant.busy &&
            !controller.machine.active &&
            s === controller.settings &&
            (conversation
              ? !!handsFreeSession &&
                session === handsFreeSession &&
                epoch === conversationEpoch &&
                (s.backgroundConversation || main.isFocused()) &&
                !!s.byteOllamaModel
              : !handsFreeSession && s.byteWake && epoch === conversationEpoch) &&
            s.localOnly &&
            s.speechProvider === 'local';
          if (!idle() || wakeBusy) break;
          wakeBusy = true;
          try {
            const heard = await service.call<{ text: string }>('transcribe', {
              audio: Buffer.from(audio).toString('base64'),
              options: {
                localModel: s.localModel,
                device: s.device,
                language: 'auto',
                byteInput: s.byteInput,
                beamSize: 1,
                quick: conversation,
                vad: true,
              },
            });
            if (!idle()) break;
            if (conversation && endsConversation(heard.text)) {
              endHandsFree();
              value = 'stop';
              break;
            }
            if (interrupt) {
              if (
                stopPhrase(heard.text) ||
                (conversation && /^(?:pause|stop|ruko|रुको)[.!?।]*$/i.test(heard.text.trim()))
              )
                stopSpeech();
              break;
            }
            if (conversation) {
              const text = heard.text.trim();
              if (!text) break;
              streamMuted = false;
              speaker.prepare(s);
              await assistant.converse(text);
              value = true;
              break;
            }
            const match = heard.text
              .trim()
              .match(/^(?:hey[,\s]+(?:byte|bite)|हे[,\s]+बाइट)(?:[ ,.!?।]+|$)(.*)$/i);
            if (!match) break;
            streamMuted = false;
            speaker.prepare(s);
            try {
              await assistant.run('chat', match[1] || 'Hello Byte');
            } catch (error) {
              stopSpeech();
              partial('');
              throw error;
            }
            value = true;
          } finally {
            wakeBusy = false;
          }
          break;
        }
        case 'model.download': {
          const { name } = operations['model.download'].parse(data);
          value = await service.call(action, data);
          preparingModel = name;
          break;
        }
        case 'health': {
          const health = await service.call<Health>('health');
          if (preparingModel && health.model.download.state !== 'downloading' && !controller.machine.active) {
            if (
              controller.settings.localModel === preparingModel &&
              health.model.available.includes(preparingModel)
            )
              controller.warm();
            preparingModel = '';
          }
          value = health;
          break;
        }
        case 'init': {
          const [history, vocabulary, health, usage, keys] = await Promise.all([
            service.call('history.list'),
            service.call('vocabulary.list'),
            service.call('health'),
            service.call('usage.list'),
            Promise.all(providerIds.map(async (id) => [id, await vault.has(id)] as const)),
          ]);
          value = {
            settings: controller.settings,
            snapshot: controller.snapshot,
            history,
            vocabulary,
            health,
            usage,
            keys: Object.fromEntries(keys),
            version: app.getVersion(),
            shortcutError,
            diagnostics: log.recent,
          };
          break;
        }
        case 'assistant.press': {
          if (assistant.busy || controller.machine.active) throw Error('Finish the current request first.');
          value = controller.press('button', operations['assistant.press'].parse(data).mode);
          break;
        }
        case 'assistant.reminders':
          value = assistant.list();
          break;
        case 'assistant.remove':
          value = assistant.remove(operations['assistant.remove'].parse(data).id);
          break;
        case 'assistant.voices':
          value = await voices();
          break;
        case 'assistant.previewVoice': {
          if (locked || controller.machine.active || assistant.busy)
            throw Error('Finish the current session first.');
          const { example, ...sample } = operations['assistant.previewVoice'].parse(data);
          const lines = {
            welcome: "Hey, I'm Byte. What's on your mind today?",
            encouragement: 'Nice work! That was the tricky part. Want to try one more?',
            support: "That sounds frustrating. Take your time… I'm here when you're ready.",
          };
          stopSpeech();
          speaker.play(lines[example], {
            ...controller.settings,
            ...sample,
            byteSpeak: true,
          });
          break;
        }
        case 'assistant.cancel':
          assistant.cancel();
          if (controller.machine.active && controller.snapshot.assistant) controller.cancel();
          stopSpeech();
          partial('');
          break;
        case 'assistant.stop':
          stopSpeech();
          break;
        case 'assistant.ask': {
          if (controller.machine.active) throw Error('Finish recording first.');
          const { mode, text } = operations['assistant.ask'].parse(data);
          stopSpeech();
          speaker.prepare(controller.settings);
          streamMuted = false;
          try {
            await assistant.run(mode, text);
          } catch (error) {
            stopSpeech();
            partial('');
            throw error;
          }
          break;
        }
        case 'assistant.clear':
          assistant.clear();
          stopSpeech();
          break;
        case 'assistant.token':
          await vault.set('whatsapp', operations['assistant.token'].parse(data).key);
          break;
        case 'assistant.hasToken':
          value = await vault.has('whatsapp');
          break;
        case 'assistant.send':
          value = await assistant.draft(operations['assistant.send'].parse(data), true);
          break;
        case 'assistant.draft':
          value = await assistant.draft(operations['assistant.draft'].parse(data));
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
          if (assistant.busy) throw Error('Finish the Byte request before saving settings.');
          endShortcutCapture();
          if (controller.machine.active)
            throw new Error('Finish or cancel dictation before changing settings.');
          const next = data as Settings;
          const changed =
            next.rewriteShortcut !== controller.settings.rewriteShortcut ||
            next.handsFreeShortcut !== controller.settings.handsFreeShortcut ||
            next.centerShortcut !== controller.settings.centerShortcut ||
            next.undoShortcut !== controller.settings.undoShortcut ||
            next.chatShortcut !== controller.settings.chatShortcut ||
            next.actionShortcut !== controller.settings.actionShortcut ||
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
          assistant.forgetContext();
          if (!next.byteSpeak || next.byteVoice !== controller.settings.byteVoice) speaker.dispose();
          if (!next.byteRemember && controller.settings.byteRemember) assistant.clear();
          if (next.autoUpdate && !controller.settings.autoUpdate) void checkUpdates();
          if (!next.studio.recover && controller.settings.studio.recover) clearRecovery();
          const preheat =
            next.studio.warm &&
            (!controller.settings.studio.warm ||
              next.localModel !== controller.settings.localModel ||
              next.device !== controller.settings.device ||
              next.speechProvider !== controller.settings.speechProvider);
          if (
            !next.localOnly ||
            next.speechProvider !== 'local' ||
            !next.byteOllamaModel ||
            next.backgroundConversation !== controller.settings.backgroundConversation
          )
            endHandsFree();
          const reportingChanged =
            next.localOnly !== controller.settings.localOnly ||
            next.usageAnalytics !== controller.settings.usageAnalytics;
          controller.settings = next;
          if (reportingChanged) reportUsage(next);
          if (preheat) controller.warm();
          selection = undefined;
          if (next.studio.invisible && byte.preferences.visible)
            byte.set({ ...byte.preferences, visible: false });
          look();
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
          value = controller.press('button');
          break;
        case 'record.release':
          controller.release('button', operations['record.release'].parse(data).session);
          break;
        case 'record.toggle':
          await controller.toggle();
          value = true;
          break;
        case 'record.level': {
          const d = data as { session: number; level: number; duration: number };
          if (d.session === controller.session && controller.machine.state === 'RECORDING') {
            byte.send({ type: 'level', level: d.level, duration: d.duration });
            if (overlay.isVisible())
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
        case 'record.endCapture': {
          const d = operations['record.endCapture'].parse(data);
          await controller.endCapture(d.session, d.disconnected);
          break;
        }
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
          storeAudio(d.session, d.audio);
          void controller.process(Buffer.from(d.audio), d.duration, d.session);
          break;
        }
        case 'clipboard.copy':
          await clipboard.writeText((data as { text: string }).text);
          value = true;
          break;
        case 'text.insert':
          value = await controller.insert((data as { text: string }).text, undefined, true);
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
          value = await saveExport(await service.call('data.export'), 'bolke-type-personal-data.json');
          break;
        case 'vocabulary.export':
          value = await saveExport(await service.call('vocabulary.list'), 'bolke-type-vocabulary.json');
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
      dialog.showErrorBox('BolKe Type could not start', String(error));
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
  stopSpeech();
  speaker.dispose();
  assistant?.dispose();
  byte?.dispose();
  push?.stop();
  controller?.cancel();
  globalShortcut.unregisterAll();
  tray?.destroy();
  log?.write('application_exit');
  void service.stop().finally(() => app.exit(0));
});
