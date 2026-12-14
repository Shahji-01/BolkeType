import { describe, it, expect, vi } from 'vitest';
import { parseIntent } from '../../electron/intents';
import { readOllamaStream } from '../../electron/providers';
import { appMatches, plainFile } from '../../electron/tasks';
import { defaults, settingsSchema } from '../../../../packages/shared/contracts';
vi.mock('electron', () => ({}));
describe('Local Byte tools', () => {
  it.each([
    ['Open Spotify', { kind: 'installed', name: 'Spotify' }],
    ['Launch Calculator', { kind: 'open', app: 'calculator' }],
    ['Open up VS Code for me', { kind: 'open', app: 'code' }],
    ['Create a Python file', { kind: 'file', value: 'main.py' }],
    ['Create a TypeScript file called demo', { kind: 'file', value: 'demo.ts' }],
    ['Find my file invoice', { kind: 'find', name: 'invoice' }],
    ['Move it to Projects', { kind: 'move', to: 'Projects' }],
    ['Rename notes.txt to release.txt', { kind: 'rename', to: 'release.txt' }],
    ['Pause music', { kind: 'media', action: 'toggle' }],
    ['Next song', { kind: 'media', action: 'next' }],
    ['Describe my screen', { kind: 'screen' }],
    ['स्क्रीन पर क्या है', { kind: 'screen' }],
    ['Message Rahul saying open Spotify', { kind: 'draft' }],
  ] as const)('routes %s', (text, expected) => expect(parseIntent(text)).toMatchObject(expected));
  it('matches exact entries first, leaving ambiguous results for review', () => {
    const entries = ['Code', 'Code Insiders', 'Studio Code'].map((Name) => ({ Name, AppID: Name }));
    expect(appMatches(entries, 'code')).toEqual(entries.slice(0, 1));
    expect(appMatches(entries, 'cod')).toHaveLength(3);
    expect(appMatches(entries, '')).toHaveLength(0);
  });
  it('limits file changes to plain document names', () => {
    for (const f of [
      '../a.txt',
      'C:\\notes.txt',
      'a.cmd',
      'con.txt',
      'a.b.txt',
      'notes.txt:stream',
      'nul .txt',
    ])
      expect(plainFile(f)).toBe(false);
    expect(plainFile('काम.txt')).toBe(true);
  });
  it('leaves wake, updates and memory off after upgrade', () => {
    const parsed = settingsSchema.parse({
      ...defaults,
      byteWake: undefined,
      autoUpdate: undefined,
      byteRemember: undefined,
    });
    expect([parsed.byteWake, parsed.autoUpdate, parsed.byteRemember]).toEqual([false, false, false]);
  });
  it('streams complete UTF-8 pieces across chunk boundaries', async () => {
    const bytes = new TextEncoder().encode(
      '{"message":{"content":"नमस्ते"}}\n{"message":{"content":" Byte"},"done":true,"eval_count":4}',
    );
    const response = new Response(
      new ReadableStream({
        start(c) {
          for (const b of bytes) c.enqueue(Uint8Array.of(b));
          c.close();
        },
      }),
    );
    const partial = vi.fn();
    expect(await readOllamaStream(response, partial)).toMatchObject({
      message: { content: 'नमस्ते Byte' },
      eval_count: 4,
    });
    expect(partial.mock.calls).toEqual([['नमस्ते'], ['नमस्ते Byte']]);
  });
  it('rejects interrupted streams', async () => {
    await expect(readOllamaStream(new Response('{}'), vi.fn())).rejects.toThrow('stopped');
  });
});
