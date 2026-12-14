import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('electron', () => ({
  clipboard: {
    read: vi.fn().mockResolvedValue([]),
    readText: vi.fn().mockResolvedValue('old'),
    writeText: vi.fn().mockResolvedValue(undefined),
  },
}));
vi.mock('../../electron/providers', () => ({
  speechAdapters: { openai: { transcribe: vi.fn() } },
  enhancementAdapters: { ollama: { enhance: vi.fn() } },
}));
import { pushKeys, PushShortcut } from '../../electron/push';
import { Controller } from '../../electron/controller';
import { defaults } from '../../../../packages/shared/contracts';
import { enhancementAdapters, speechAdapters } from '../../electron/providers';
import type { LocalService } from '../../electron/service';
import type { Vault } from '../../electron/vault';

function fixture() {
  const call = vi.fn(async (action: string): Promise<unknown> => {
    if (action === 'native.capture') return { handle: 0, pid: 0 };
    if (action === 'transcribe') return { text: 'Use useEffect with 42 items.', language: 'en' };
    if (action === 'vocabulary.list' || action === 'usage.list') return [];
    return true;
  });
  const controller = new Controller(
    { call } as unknown as LocalService,
    { get: vi.fn().mockResolvedValue('key') } as unknown as Vault,
    vi.fn(),
  );
  controller.settings = structuredClone(defaults);
  return { controller, call };
}
async function record(controller: Controller) {
  await controller.toggle();
  controller.started(controller.session);
  await controller.toggle();
}
beforeEach(() => vi.clearAllMocks());
describe('dictation orchestration', () => {
  it('keeps repeated recognition in preview without changing the original or pasting it', async () => {
    const { controller, call } = fixture();
    const original = call.getMockImplementation()!;
    const text = 'Implement refresh token rotation in the Express authentication middleware. '.repeat(7);
    call.mockImplementation(async (action) =>
      action === 'transcribe' ? { text, language: 'en' } : original(action),
    );
    controller.settings.insertion = 'auto';
    const insert = vi.spyOn(controller, 'insert');
    await record(controller);
    await controller.process(Buffer.from('wave'), 10, controller.session);
    expect(controller.snapshot.original).toBe(text);
    expect(controller.snapshot.text).toBe(text);
    expect(controller.snapshot.warning).toContain('Review');
    expect(insert).not.toHaveBeenCalled();
  });
  it('keeps brief deliberate repetition eligible for insertion', async () => {
    const { controller, call } = fixture();
    const original = call.getMockImplementation()!;
    call.mockImplementation(async (action) =>
      action === 'transcribe' ? { text: 'Yes, yes, yes.', language: 'en' } : original(action),
    );
    controller.settings.insertion = 'auto';
    const insert = vi.spyOn(controller, 'insert').mockResolvedValue('');
    await record(controller);
    await controller.process(Buffer.from('wave'), 1, controller.session);
    expect(insert).toHaveBeenCalledWith('Yes, yes, yes.');
  });
  it('saves original/final once and rejects duplicate processing', async () => {
    const { controller, call } = fixture();
    await record(controller);
    await controller.process(Buffer.from('wave'), 2, controller.session);
    await controller.process(Buffer.from('wave'), 2, controller.session);
    expect(controller.snapshot.state).toBe('COMPLETED');
    expect(call.mock.calls.filter((c) => c[0] === 'history.add')).toHaveLength(1);
    expect(enhancementAdapters.ollama.enhance).not.toHaveBeenCalled();
  });
  it('blocks cloud audio in local-only mode', async () => {
    const { controller } = fixture();
    controller.settings.speechProvider = 'openai';
    await record(controller);
    await controller.process(Buffer.from('wave'), 2, controller.session);
    expect(controller.snapshot.error).toContain('Local-only');
    expect(speechAdapters.openai.transcribe).not.toHaveBeenCalled();
  });
  it('preserves raw text when enhancement changes an identifier', async () => {
    const { controller } = fixture();
    controller.settings.mode = 'developer';
    controller.settings.enhancementProvider = 'ollama';
    vi.mocked(enhancementAdapters.ollama.enhance).mockResolvedValue({
      text: 'Use effect with 43 items.',
      inputTokens: 10,
      outputTokens: 10,
    });
    await record(controller);
    await controller.process(Buffer.from('wave'), 2, controller.session);
    expect(controller.snapshot.text).toBe('Use useEffect with 42 items.');
    expect(controller.snapshot.warning).toContain('Original transcript preserved');
  });
  it('cancellation suppresses late inference output and history', async () => {
    const { controller, call } = fixture();
    let resolve!: (value: unknown) => void;
    call.mockImplementation(async (action: string) =>
      action === 'transcribe'
        ? new Promise((r) => {
            resolve = r;
          })
        : action === 'native.capture'
          ? { handle: 0, pid: 0 }
          : [],
    );
    await record(controller);
    const processing = controller.process(Buffer.from('wave'), 2, controller.session);
    await vi.waitFor(() => expect(resolve).toBeTypeOf('function'));
    controller.cancel();
    resolve({ text: 'late text', language: 'en' });
    await processing;
    expect(controller.snapshot.state).toBe('CANCELLED');
    expect(call.mock.calls.some((c) => c[0] === 'history.add')).toBe(false);
  });
  it('retains failed audio for retry and honors disabled history', async () => {
    const { controller, call } = fixture();
    controller.settings.historyEnabled = false;
    const original = call.getMockImplementation()!;
    let fail = true;
    call.mockImplementation(async (action) => {
      if (action === 'transcribe' && fail) {
        fail = false;
        throw new Error('offline');
      }
      return original(action);
    });
    await record(controller);
    await controller.process(Buffer.from('wave'), 2, controller.session);
    expect(controller.snapshot.canRetry).toBe(true);
    await controller.retry();
    expect(controller.snapshot.state).toBe('COMPLETED');
    expect(call.mock.calls.some((c) => c[0] === 'history.add')).toBe(false);
  });
});
describe('push-to-talk and dismissal', () => {
  it('defaults to hold, preserves legacy custom toggles and honors a saved change', async () => {
    const { controller, call } = fixture();
    for (const [saved, expected] of [
      [{}, 'hold'],
      [{ shortcut: defaults.shortcut }, 'hold'],
      [{ shortcut: 'Control+Shift+F8' }, 'toggle'],
      [{ shortcut: 'Control+Shift+F8', shortcutMode: 'hold', soundEffects: false }, 'hold'],
    ] as const) {
      call.mockResolvedValueOnce(saved);
      await controller.initialize();
      expect(controller.settings.shortcutMode).toBe(expected);
      expect(controller.settings.soundEffects).toBe(!('soundEffects' in saved));
    }
  });
  it('parses only supported modified keys', () => {
    expect(pushKeys(defaults.pushShortcut)).toEqual([17, 18, 32]);
    expect(pushKeys('Ctrl+Shift+F8')).toEqual([17, 16, 119]);
    for (const key of ['', 'A', 'Alt+Alt+F9', 'Shift+Escape', 'Control+F25', 'Ctrl++', 'Super+Space'])
      expect(() => pushKeys(key)).toThrow();
  });
  it('cancels release before capture and ignores late startup', async () => {
    const { controller } = fixture();
    const session = controller.press('button')!;
    controller.release('button', session);
    await Promise.resolve();
    controller.started(session);
    expect(controller.snapshot.state).toBe('CANCELLED');
    expect(controller.snapshot.hold).toBeUndefined();
  });
  it('ignores key repeat, other inputs, duplicate and stale releases', async () => {
    const { controller } = fixture();
    const session = controller.press('shortcut')!;
    await Promise.resolve();
    controller.started(session);
    expect(controller.press('shortcut')).toBeUndefined();
    controller.release('button', session);
    expect(controller.snapshot.state).toBe('RECORDING');
    controller.release('shortcut', session);
    controller.release('shortcut', session);
    expect(controller.snapshot.state).toBe('STOPPING');
    controller.cancel();
    await controller.toggle();
    controller.started(controller.session);
    controller.release('shortcut', session);
    expect(controller.snapshot.state).toBe('RECORDING');
  });
  it('suppresses repeats after Escape until the original hold ends', async () => {
    const { controller } = fixture();
    let release!: (released: boolean) => void;
    const call = vi.fn(
      () =>
        new Promise<boolean>((r) => {
          release = r;
        }),
    );
    const watch = new PushShortcut(controller, { call } as unknown as LocalService);
    const keys = pushKeys(defaults.pushShortcut);
    const waiting = watch.press(keys);
    controller.cancel();
    await watch.press(keys);
    expect(call).toHaveBeenCalledTimes(1);
    release(true);
    await waiting;
    expect(controller.machine.state).toBe('CANCELLED');
  });
  it('stops capture safely when the release check fails', async () => {
    const { controller } = fixture();
    const watch = new PushShortcut(controller, {
      call: vi.fn().mockRejectedValue(new Error('lost')),
    } as unknown as LocalService);
    await watch.press(pushKeys(defaults.pushShortcut));
    expect(controller.machine.state).toBe('CANCELLED');
  });
  it('drops retry audio and dismisses failure even after repeated clicks', async () => {
    const { controller, call } = fixture();
    await record(controller);
    call.mockRejectedValueOnce(new Error('No speech detected.'));
    await controller.process(Buffer.from('wave'), 2, controller.session);
    expect(controller.snapshot.canRetry).toBe(true);
    controller.discard();
    controller.discard();
    expect(controller.snapshot).toMatchObject({
      state: 'IDLE',
      error: '',
      warning: '',
      canRetry: false,
      duration: 0,
    });
    await expect(controller.retry()).rejects.toThrow('No failed audio');
  });
});
