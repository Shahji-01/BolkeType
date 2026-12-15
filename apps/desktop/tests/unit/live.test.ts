import { it, expect, vi } from 'vitest';
import { defaults, operations } from '../../../../packages/shared/contracts';
import { formatSpeech, correction } from '../../../../packages/shared/studio';
import { canStream, LiveWriter } from '../../electron/live';

it('sends only the delta, with a UTF-16 caret, including a simultaneous final result', async () => {
  const send = vi.fn(async (caret: number, text: string) => ({
    state: 'inserted' as const,
    caret: caret + text.length,
  }));
  const writer = new LiveWriter(2, send, () => true);
  await Promise.all([writer.append('Hi 🚀'), writer.append('Hi 🚀 नमस्ते'), writer.append('Hi 🚀 नमस्ते')]);
  expect(send.mock.calls).toEqual([
    [2, 'Hi 🚀'],
    [7, ' नमस्ते'],
  ]);
  await writer.append('Bye');
  expect(writer.stopped).toBe(true);
  expect(send).toHaveBeenCalledTimes(2);
});
it('stops on ambiguous writes and never overwrites the editor', async () => {
  const send = vi.fn(async () => ({ state: 'uncertain' as const }));
  const writer = new LiveWriter(2, send, () => true);
  await writer.append('Hey');
  await writer.append('Hey again');
  expect(send).toHaveBeenCalledTimes(1);
  expect(writer.stopped).toBe(true);
  const cancelled = new LiveWriter(1, send, () => false);
  await cancelled.append('Hello');
  expect(send).toHaveBeenCalledTimes(1);
});
it('defers private, rewrite and review sessions', () => {
  const s = structuredClone(defaults);
  s.onboarded = true;
  s.studio.fast = true;
  s.studio.liveTyping = true;
  expect(canStream(s)).toBe(true);
  for (const extra of [
    { confidence: true },
    { privateSession: true },
    { style: 'Professional English' as const },
    { replacements: [{ cue: 'hi', text: 'welcome' }] },
  ]) {
    expect(canStream({ ...s, studio: { ...s.studio, ...extra } })).toBe(false);
  }
});
it('corrects Hindi and mixed dates, times and capitalization', () => {
  expect(formatSpeech('Meet Monday, sorry, Tuesday at 5 pm, no wait 6 pm')).toBe('Meet Tuesday at 6 pm');
  expect(formatSpeech('मिलना सोमवार नहीं मंगलवार को ५ बजे नहीं ६ बजे')).toBe('मिलना मंगलवार को ६ बजे');
  expect(correction('Try git hub', 'Try GitHub')?.preferred).toBe('GitHub');
  expect(correction('Hi abhinav', 'Hi Abhinav')?.preferred).toBe('Abhinav');
  expect(correction('Hey Maya', 'Hey Nisha Singh')).toBeUndefined();
});
it('accepts only the three built-in companions', () => {
  for (const name of ['Byte', 'Switch', 'Dot', 'bad'])
    expect(operations['byte.set'].safeParse({ visible: true, size: 128, companion: name }).success).toBe(
      name !== 'bad',
    );
});
