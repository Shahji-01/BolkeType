import { operations } from '../../../../packages/shared/contracts';
import { expect, it } from 'vitest';
import { brief, similarity } from '../../../../packages/shared/workspace';
import { resolveStyle, snippet, studioSchema } from '../../../../packages/shared/studio';
import { voiceEdit } from '../../../../packages/shared/flow';
it('gives title rules priority over executable defaults', () => {
  const s = studioSchema.parse({
    sites: [{ site: 'Gmail', style: 'Email' }],
    apps: [{ app: 'chrome', style: 'Shorter' }],
  });
  expect(resolveStyle(s, 'chrome.exe', 'Gmail')).toBe('Email');
  expect(resolveStyle(s, 'chrome.exe')).toBe('Shorter');
  expect(s.extended || s.privateSession || s.ghost).toBe(false);
});
it('expands only the longest matching cue and preserves literal input', () => {
  const s = studioSchema.parse({
    replacements: [
      { cue: 'log', text: '{input}' },
      { cue: 'log time', text: '{date} · {input}' },
    ],
  });
  expect(snippet('Log time Call {date}', s)).toBe(new Date().toLocaleDateString() + ' · Call {date}');
  expect(snippet('log', s)).toBeUndefined();
});
it('requires an unambiguous target', () => {
  expect(voiceEdit('run and run', 'replace second occurrence of run with walk')).toBe('run and walk');
  expect(voiceEdit('a\n\nb\nc', 'delete last paragraph')).toBe('a');
  expect(() => voiceEdit('run', 'change third occurrence of run to walk')).toThrow();
});
it('handles empty vectors and creates a local project brief', () => {
  expect(similarity([1, 2], [2, 4])).toBe(1);
  expect(similarity([0], [0])).toBe(0);
  expect(brief('Cursor', 'Fix', 'TypeScript')).toContain('TypeScript');
});
it('accepts a ten minute mono checkpoint and bounds larger requests', () => {
  const audio = new ArrayBuffer(19200044);
  expect(operations['studio.checkpoint'].safeParse({ session: 1, audio }).success).toBe(true);
  expect(
    operations['studio.checkpoint'].safeParse({ session: 1, audio: new ArrayBuffer(19200045) }).success,
  ).toBe(false);
  expect(operations['dictation.process'].safeParse({ session: 1, audio, duration: 600 }).success).toBe(true);
});
