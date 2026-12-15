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
import { encodeWav } from '../../src/audio';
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
  controller.settings.onboarded = true;
  return { controller, call };
}
async function record(controller: Controller) {
  await controller.toggle();
  controller.started(controller.session);
  await controller.toggle();
}
beforeEach(() => vi.clearAllMocks());
describe('dictation orchestration', () => {
  it('skips model warmup on battery without overwriting preferences', () => {
    const { controller, call } = fixture();
    controller.settings.studio.warm = true;
    controller.onBattery = () => true;
    controller.warm();
    expect(call).not.toHaveBeenCalled();
    controller.onBattery = () => false;
    controller.warm();
    expect(call).toHaveBeenCalledWith('model.warm', expect.anything());
  });
  it('keeps protected values intact and refuses cloud-only draft edits', async () => {
    const { controller } = fixture();
    const answer = vi.spyOn(controller, 'answer').mockResolvedValue('Use 9 items.');
    controller.settings.enhancementProvider = 'openai';
    await expect(controller.revise('Use 42 items.', 'shorten', new AbortController().signal)).rejects.toThrow(
      'Ollama',
    );
    expect(answer).not.toHaveBeenCalled();
    controller.settings.byteOllamaModel = 'test-local';
    await expect(controller.revise('Use 42 items.', 'shorten', new AbortController().signal)).rejects.toThrow(
      'protected',
    );
  });
  it('requires review for tech Hinglish and never dispatches live or final text', async () => {
    const { controller, call } = fixture();
    controller.settings.byteOllamaModel = 'local-test';
    controller.settings.studio.output = 'Technical Hinglish';
    controller.settings.studio.liveTyping = true;
    controller.settings.studio.fast = true;
    vi.spyOn(controller, 'answer').mockResolvedValue('42 items ke saath useEffect use karo.');
    await record(controller);
    await controller.process(
      Buffer.from(encodeWav([new Float32Array(32000).fill(0.25)], 16000)),
      2,
      controller.session,
    );
    expect(controller.snapshot.text).toContain('ke saath useEffect');
    expect(controller.snapshot.warning).toContain('Review');
    expect(call.mock.calls.flat()).not.toContain('native.paste');
    expect(call.mock.calls.flat()).not.toContain('native.live');
    expect(controller.settings.insertion).toBe('auto');
  });
  it('dispatches before local bookkeeping and never retries an inserted result on history failure', async () => {
    const { controller, call } = fixture();
    const original = call.getMockImplementation()!;
    const order: string[] = [];
    call.mockImplementation(async (action) => {
      order.push(action);
      if (action === 'history.add') throw Error('disk full');
      return original(action);
    });
    vi.spyOn(controller, 'insert').mockImplementation(async () => {
      order.push('insert');
      return '';
    });
    await record(controller);
    expect(order).toContain('vocabulary.list');
    await controller.process(Buffer.from('wave'), 2, controller.session);
    expect(order.indexOf('insert')).toBeGreaterThan(-1);
    for (const key of ['history.add', 'usage.add'])
      expect(order.indexOf(key)).toBeGreaterThan(order.indexOf('insert'));
    expect(controller.snapshot).toMatchObject({ state: 'COMPLETED', canRetry: false });
    expect(controller.snapshot.warning).toContain('could not be saved');
  });
  it('preserves partial speech for review after disconnection and ignores stale stops', async () => {
    const { controller } = fixture();
    const insert = vi.spyOn(controller, 'insert');
    await controller.toggle();
    const session = controller.session;
    controller.started(session);
    await controller.endCapture(session - 1, true);
    expect(controller.snapshot.state).toBe('RECORDING');
    await controller.endCapture(session, true);
    await controller.process(Buffer.from('wave'), 2, session);
    expect(controller.snapshot.text).toContain('useEffect');
    expect(controller.snapshot.warning).toContain('disconnected');
    expect(insert).not.toHaveBeenCalled();
  });
  it('drops incomplete Byte commands on a lost microphone', async () => {
    const { controller, call } = fixture();
    await controller.toggle(undefined, 'actions');
    controller.started(controller.session);
    await controller.endCapture(controller.session, true);
    expect(controller.snapshot.state).toBe('FAILED');
    expect(call.mock.calls.flat()).not.toContain('transcribe');
    expect(controller.snapshot.canRetry).toBe(false);
  });
  it('writes one live phrase before release and sends only the remaining speech at Stop', async () => {
    const { controller, call } = fixture();
    controller.settings.studio.fast = true;
    controller.settings.studio.liveTyping = true;
    const chunks = [new Float32Array(16000).fill(0.3), new Float32Array(16000).fill(0.5)];
    const writes: string[] = [];
    const original = call.getMockImplementation()!;
    call.mockImplementation(async (action: string, input?: { text?: string; caret?: number }) => {
      if (action === 'native.capture') return { handle: 101, pid: 222, focus: 30 };
      if (action === 'native.live') {
        if (!input?.text) return { state: 'ready', caret: 0 };
        writes.push(input.text);
        return { state: 'inserted', caret: (input.caret ?? 0) + input.text.length };
      }
      if (action === 'preview' || action === 'transcribe')
        return { text: action === 'preview' ? 'Hello' : 'world', language: 'en' };
      return original(action);
    });
    await controller.toggle();
    controller.started(controller.session);
    await controller.phrase(controller.session, Buffer.from(encodeWav(chunks.slice(0, 1), 16000)), 0);
    expect(writes).toEqual(['Hello']);
    await controller.toggle();
    await controller.process(Buffer.from(encodeWav(chunks, 16000)), 2, controller.session);
    expect(writes).toEqual(['Hello', ' world']);
    expect(controller.snapshot.text).toBe('Hello world');
    expect(call.mock.calls.flat()).not.toContain('native.paste');
  });
  it('previews the setup sample without changing the auto insertion preference', async () => {
    const { controller } = fixture();
    controller.settings.onboarded = false;
    const insert = vi.spyOn(controller, 'insert');
    await record(controller);
    await controller.process(Buffer.from('wave'), 2, controller.session);
    expect(controller.snapshot.text).toContain('useEffect');
    expect(insert).not.toHaveBeenCalled();
    expect(controller.settings.insertion).toBe('auto');
  });
  it('rejects a changed child field and reported password boxes before pasting', async () => {
    const { controller, call } = fixture();
    const target = { handle: 12, pid: 33, focus: 5 };
    call.mockResolvedValueOnce({ ...target, focus: 6 });
    expect(await controller.insert('Test', target)).toMatch(/Focus changed/);
    call.mockResolvedValueOnce({ ...target, password: true });
    await controller.toggle();
    expect(controller.snapshot.error).toMatch(/password/);
    expect(call.mock.calls.some(([k]) => k === 'native.paste')).toBe(false);
  });
  it('uses configured direct input with a matching native focus token', async () => {
    const { controller, call } = fixture();
    const target = { handle: 25, pid: 201, focus: 26, executable: 'code.exe' };
    controller.settings.studio.directApps = 'Code';
    call.mockResolvedValueOnce(target).mockResolvedValueOnce(1).mockResolvedValueOnce({ inserted: true });
    expect(await controller.insert('नमस्ते', target)).toBe('');
    expect(call).toHaveBeenCalledWith('native.paste', expect.objectContaining({ focus: 26, text: 'नमस्ते' }));
  });
  it('never inserts an unreviewed personalized rewrite', async () => {
    const { controller } = fixture();
    controller.settings.byteOllamaModel = 'local';
    controller.settings.studio.profiles = [
      {
        name: 'mine',
        tone: 'Neutral',
        length: 12,
        language: 'Keep language',
        emoji: 'Avoid',
        punctuation: 'Minimal',
        app: '',
      },
    ];
    controller.settings.studio.activeProfile = 'mine';
    const insert = vi.spyOn(controller, 'insert');
    vi.spyOn(controller, 'answer').mockResolvedValue('Please use useEffect with 42 items.');
    await record(controller);
    await controller.process(Buffer.from('voice'), 4, controller.session);
    expect(controller.snapshot.text).toBe('Please use useEffect with 42 items.');
    expect(controller.snapshot.warning).toMatch(/mine/);
    expect(insert).not.toHaveBeenCalled();
  });
  it('excludes apps before microphone activation', async () => {
    const { controller, call } = fixture();
    controller.settings.studio.blocked = 'Teams,Code.exe';
    call.mockResolvedValueOnce({ handle: 1, pid: 99, executable: 'code.exe' });
    await controller.toggle();
    expect(controller.snapshot.state).toBe('FAILED');
    expect(controller.snapshot.error).toMatch(/blocked/);
  });
  it('private dictation skips history and browser matching', async () => {
    const { controller, call } = fixture();
    controller.settings.studio.privateSession = true;
    controller.settings.studio.sites = [{ site: 'Gmail', style: 'Email' }];
    await record(controller);
    expect(call).toHaveBeenCalledWith('native.capture', { sites: [], caret: false });
    await controller.process(Buffer.from('wave'), 5, controller.session);
    expect(call.mock.calls.some(([name]) => name === 'history.add')).toBe(false);
    expect(controller.snapshot.state).toBe('COMPLETED');
  });
  it('chooses automatic insertion on first run and respects an existing preference', async () => {
    const { controller, call } = fixture();
    call.mockResolvedValueOnce({});
    await controller.initialize();
    expect(controller.settings.insertion).toBe('auto');
    expect(controller.settings.studio).toMatchObject({ fast: true, warm: true });
    call.mockResolvedValueOnce({ insertion: 'preview' });
    await controller.initialize();
    expect(controller.settings.insertion).toBe('preview');
  });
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
    const paste = vi.spyOn(controller, 'insert');
    vi.mocked(enhancementAdapters.ollama.enhance).mockResolvedValue({
      text: 'Use effect with 43 items.',
      inputTokens: 10,
      outputTokens: 10,
    });
    await record(controller);
    await controller.process(Buffer.from('wave'), 2, controller.session);
    expect(controller.snapshot.text).toBe('Use useEffect with 42 items.');
    expect(controller.snapshot.warning).toContain('Original transcript preserved');
    expect(paste).not.toHaveBeenCalled();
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
