import type { AssistantMode } from '../../../packages/shared/contracts';
import type { Controller } from './controller';
import type { LocalService } from './service';

const modifiers = new Map([
  ['control', 17],
  ['ctrl', 17],
  ['commandorcontrol', 17],
  ['cmdorctrl', 17],
  ['shift', 16],
  ['alt', 18],
]);

// Electron owns registration. Only the active chord is checked for release.
export function pushKeys(shortcut: string): number[] {
  const parts = shortcut.toLowerCase().split('+');
  const key = parts.pop() ?? '';
  const codes = parts.map((k) => modifiers.get(k) ?? 0);
  const primary =
    key === 'space'
      ? 32
      : /^[a-z0-9]$/.test(key)
        ? key.toUpperCase().charCodeAt(0)
        : /^f([1-9]|1\d|2[0-4])$/.test(key)
          ? 111 + Number(key.slice(1))
          : 0;
  if (!primary || !codes.length || codes.includes(0) || new Set(codes).size !== codes.length)
    throw new Error('For push-to-talk, combine Ctrl, Shift or Alt with Space, a letter, a digit or F1–F24.');
  return [...codes, primary];
}

export class PushShortcut {
  private held?: AbortController;
  constructor(
    private controller: Controller,
    private service: LocalService,
  ) {}
  stop() {
    this.held?.abort();
    this.held = undefined;
  }
  async press(keys: number[], assistant?: AssistantMode) {
    if (this.held || this.controller.machine.active) return;
    const held = new AbortController();
    this.held = held;
    const session = this.controller.press('shortcut', assistant);
    if (session === undefined) {
      this.stop();
      return;
    }
    try {
      // Keep the key latched after Escape or a manual Stop until physically released.
      while (!held.signal.aborted) {
        const signal = AbortSignal.any([held.signal, AbortSignal.timeout(1200)]);
        const released = await this.service.call<boolean>('native.wait-release', { keys }, signal);
        if (released === true) break;
        if (released !== false) throw new Error('Invalid release response');
      }
      if (!held.signal.aborted) this.controller.release('shortcut', session);
    } catch {
      if (
        !held.signal.aborted &&
        session === this.controller.session &&
        this.controller.snapshot.hold === 'shortcut'
      ) {
        this.controller.cancel();
      }
    } finally {
      if (this.held === held) this.held = undefined;
    }
  }
}
