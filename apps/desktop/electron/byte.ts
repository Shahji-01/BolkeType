import { app, BrowserWindow, Menu, screen, clipboard, type MenuItemConstructorOptions } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import type { Controller } from './controller';
import type { AppEvent, BytePreferences } from '../../../packages/shared/contracts';

const sizes = [96, 128, 176];
export class ByteWindow {
  window?: BrowserWindow;
  bubble?: BrowserWindow;
  private caption?: Extract<AppEvent, { type: 'byte.caption' }>;
  private hideTimer?: ReturnType<typeof setTimeout>;
  private ready = false;
  get showingCaption() {
    return !!this.caption;
  }
  matchesCaption(text: string) {
    return this.caption?.text === text.slice(0, 1400);
  }
  captionReady() {
    this.ready = true;
    this.placeCaption();
  }
  private placeCaption() {
    const win = this.bubble,
      data = this.caption;
    if (!win || !this.position || !data) return;
    const { x, y } = this.position,
      size = this.prefs.size;
    const area = screen.getDisplayNearestPoint(this.position).workArea;
    const before = x - area.x,
      after = area.x + area.width - x - size;
    const left = after < 338 && before > after;
    const width = Math.min(338, Math.max(1, (left ? before : after) + 10));
    const height = Math.min(164, area.height);
    win.setBounds({
      width,
      height,
      x: left ? x - width + 10 : x + size - 10,
      y: Math.max(area.y, Math.min(area.y + area.height - height, Math.round(y + size * 0.41 - height / 2))),
    });
    if (this.ready && (data.left !== left || !win.isVisible())) {
      data.left = left;
      win.webContents.send('gupshup:event', data);
      win.showInactive();
    }
  }
  showCaption(text: string, voiced: boolean) {
    this.clearCaption();
    if (!this.window || !this.prefs.visible) return;
    this.caption = { type: 'byte.caption', text: text.slice(0, 1400), left: false, duration: 0, start: 0 };
    const win = (this.bubble = new BrowserWindow({
      title: 'Byte reply',
      show: false,
      transparent: true,
      frame: false,
      hasShadow: false,
      focusable: false,
      skipTaskbar: true,
      alwaysOnTop: true,
      resizable: false,
      webPreferences: {
        preload: this.preload,
        contextIsolation: true,
        sandbox: true,
        nodeIntegration: false,
        backgroundThrottling: false,
      },
    }));
    win.setIgnoreMouseEvents(true);
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    win.webContents.on('will-navigate', (e) => e.preventDefault());
    win.on('closed', () => {
      if (this.bubble === win) {
        this.bubble = undefined;
        this.clearCaption();
      }
    });
    void win.loadURL(this.url.replace(/#byte$/, '#caption')).catch(() => {
      if (this.bubble === win) this.clearCaption();
    });
    if (!voiced) {
      const duration = Math.min(90000, Math.max(2500, text.length * 56));
      this.startCaption(duration);
      this.hideTimer = setTimeout(() => this.clearCaption(), duration + 3500);
    }
  }
  startCaption(ms: number) {
    if (!this.caption) return;
    this.caption.duration = ms || this.caption.text.length * 60;
    this.caption.start = Date.now();
    if (this.ready) this.bubble?.webContents.send('gupshup:event', this.caption);
  }
  finishCaption() {
    if (!this.caption) return;
    this.startCaption(1);
    clearTimeout(this.hideTimer);
    this.hideTimer = setTimeout(() => this.clearCaption(), 3200);
  }
  clearCaption() {
    clearTimeout(this.hideTimer);
    this.caption = undefined;
    this.ready = false;
    const win = this.bubble;
    this.bubble = undefined;
    win?.destroy();
    if (win) this.refreshEscape();
  }
  private prefs: BytePreferences = { visible: false, size: 128 };
  private position?: { x: number; y: number };
  private file = path.join(app.getPath('userData'), 'byte.json');
  private timer?: ReturnType<typeof setTimeout>;
  private session?: number;
  constructor(
    private controller: Controller,
    private preload: string,
    private url: string,
    private open: (settings: boolean | 'assistant') => void,
    private changed: (event: AppEvent) => void,
    private refreshEscape: () => void,
  ) {
    try {
      const p = JSON.parse(fs.readFileSync(this.file, 'utf8'));
      if (sizes.includes(p.size)) this.prefs = { visible: p.visible === true, size: p.size };
      if (Number.isSafeInteger(p.x) && Number.isSafeInteger(p.y)) this.position = { x: p.x, y: p.y };
    } catch {
      /* First launch uses the hidden default. */
    }
    screen.on('display-removed', () => this.layout());
    screen.on('display-metrics-changed', () => this.layout());
  }
  get preferences() {
    return this.prefs;
  }
  private persist() {
    clearTimeout(this.timer);
    try {
      fs.writeFileSync(this.file, JSON.stringify({ ...this.prefs, ...this.position }));
    } catch {
      /* Keep session preferences if the profile is read-only. */
    }
  }
  private layout() {
    const win = this.window;
    if (!win || win.isDestroyed()) return;
    const side = this.prefs.size;
    const area = (this.position ? screen.getDisplayNearestPoint(this.position) : screen.getPrimaryDisplay())
      .workArea;
    const maxX = area.x + area.width - side,
      maxY = area.y + area.height - side;
    const x = Math.max(area.x, Math.min(maxX, this.position?.x ?? maxX - 32));
    const y = Math.max(area.y, Math.min(maxY, this.position?.y ?? maxY - 30));
    this.position = { x, y };
    win.setBounds({ x, y, width: side, height: side });
    this.placeCaption();
  }
  move(dx: number, dy: number) {
    if (!this.position) return;
    this.position = { x: this.position.x + dx, y: this.position.y + dy };
    this.layout();
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.persist(), 250);
  }
  set(value: BytePreferences) {
    this.prefs = value;
    this.sync();
    this.persist();
    this.changed({ type: 'byte.preferences', value });
  }
  sync() {
    if (!this.prefs.visible) {
      this.clearCaption();
      this.cancel();
      this.window?.destroy();
      this.window = undefined;
      return;
    }
    if (this.window) {
      this.layout();
      this.window.showInactive();
      return;
    }
    const win = (this.window = new BrowserWindow({
      title: 'Byte',
      width: this.prefs.size,
      height: this.prefs.size,
      transparent: true,
      backgroundColor: '#00000000',
      hasShadow: false,
      frame: false,
      resizable: false,
      focusable: false,
      alwaysOnTop: true,
      skipTaskbar: true,
      show: false,
      webPreferences: {
        preload: this.preload,
        contextIsolation: true,
        sandbox: true,
        nodeIntegration: false,
        backgroundThrottling: false,
      },
    }));
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    win.webContents.on('will-navigate', (event) => event.preventDefault());
    win.webContents.on('render-process-gone', () => {
      if (this.window === win) this.set({ ...this.prefs, visible: false });
    });
    win.on('closed', () => {
      if (this.window === win) {
        this.clearCaption();
        this.cancel();
        this.window = undefined;
      }
    });
    this.layout();
    win.once('ready-to-show', () => {
      if (this.window === win) win.showInactive();
    });
    void win.loadURL(this.url).catch(() => {
      if (this.window === win) this.set({ ...this.prefs, visible: false });
    });
  }
  send(event: AppEvent) {
    if (event.type === 'state')
      event = {
        type: 'byte.state',
        state: event.snapshot.state,
        review:
          !event.snapshot.assistant &&
          (Boolean(event.snapshot.warning) || this.controller.settings.insertion === 'preview'),
      };
    if (
      event.type === 'assistant.reaction' ||
      event.type === 'assistant.speaking' ||
      event.type === 'byte.state' ||
      event.type === 'level'
    )
      this.window?.webContents.send('gupshup:event', event);
  }
  press() {
    if (this.session === undefined) this.session = this.controller.press('byte');
  }
  release() {
    if (this.session !== undefined) this.controller.release('byte', this.session);
    this.session = undefined;
  }
  cancel() {
    if (this.session === this.controller.session && this.controller.snapshot.hold === 'byte')
      this.controller.cancel();
    this.session = undefined;
  }
  menu() {
    const c = this.controller;
    const snapshot = c.snapshot;
    const items: MenuItemConstructorOptions[] = [];
    // Native actions keep transcript contents out of the companion renderer.
    const add = (label: string, run: () => unknown) =>
      items.push({
        label,
        click: () => {
          if (c.snapshot !== snapshot) return;
          void Promise.resolve(run()).catch(() => this.open(false));
        },
      });
    if (snapshot.state === 'RECORDING') add('Stop recording', () => c.toggle());
    if (c.machine.active) add('Cancel dictation', () => c.cancel());
    if (snapshot.canRetry) add('Retry dictation', () => c.retry());
    if (snapshot.state === 'COMPLETED' && snapshot.text) {
      add('Copy transcript', () => clipboard.writeText(snapshot.text));
      add('Insert transcript', async () => {
        if (await c.insert(snapshot.text)) this.open(false);
      });
    }
    if (snapshot.state === 'FAILED' || snapshot.state === 'COMPLETED')
      add('Dismiss result', () => c.discard());
    if (items.length) items.push({ type: 'separator' });
    Menu.buildFromTemplate([
      ...items,
      { label: 'Talk to Byte', click: () => this.open('assistant') },
      { label: 'Open GupShup Likho', click: () => this.open(false) },
      { label: 'Settings', click: () => this.open(true) },
      {
        label: 'Size',
        submenu: sizes.map((size) => ({
          label: size + ' px',
          type: 'radio' as const,
          checked: this.prefs.size === size,
          click: () => this.set({ ...this.prefs, size }),
        })),
      },
      {
        label: 'Reset position',
        click: () => {
          this.position = undefined;
          this.set(this.prefs);
        },
      },
      { label: 'Hide Byte', click: () => this.set({ ...this.prefs, visible: false }) },
      { type: 'separator' },
      { label: 'Quit GupShup Likho', click: () => app.quit() },
    ]).popup();
  }
  dispose() {
    this.clearCaption();
    this.persist();
    this.cancel();
  }
}
