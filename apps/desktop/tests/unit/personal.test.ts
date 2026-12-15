import { it, expect, vi } from 'vitest';
import { profileFor, profileFrom, indianMoney, voiceGuide } from '../../../../packages/shared/personal';
import { studioSchema } from '../../../../packages/shared/studio';
import { Phrases } from '../../electron/phrases';
import { encodeWav } from '../../src/audio';
const wav = (...levels: number[]) =>
  Buffer.from(
    encodeWav(
      levels.map((n) => new Float32Array(16000).fill(n)),
      16000,
    ),
  );
const first = async () => ({ text: 'Hello', language: 'en', uncertain: ['Hello'] });
it('reuses only a matching immutable audio prefix and preserves spoken tails', async () => {
  const phrases = new Phrases();
  await phrases.commit(wav(0.4), first);
  const decode = vi.fn(async (buf: Buffer) => ({ bytes: buf.length, text: 'नमस्ते', language: 'hi' }));
  expect((await phrases.finish(wav(0.4, 0), decode)).text).toBe('Hello');
  expect(decode).not.toHaveBeenCalled();
  expect(await phrases.finish(wav(0.4, 0.2), decode)).toMatchObject({
    text: 'Hello नमस्ते',
    uncertain: ['Hello'],
  });
  expect(decode.mock.calls[0][0]).toEqual(wav(0.2));
  await phrases.finish(wav(0.5, 0.2), decode);
  expect(decode.mock.calls[1][0]).toEqual(wav(0.5, 0.2));
});
it('falls back to the complete recording on failed or empty tail recognition', async () => {
  const cache = new Phrases();
  await cache.commit(wav(0.3), first);
  const decoder = vi
    .fn()
    .mockRejectedValueOnce(Error('busy'))
    .mockResolvedValueOnce(await first());
  await cache.finish(wav(0.3, 0.6), decoder);
  expect(decoder.mock.calls.at(-1)?.[0]).toEqual(wav(0.3, 0.6));
});
it('awaits an in-flight decode and does not repeat a completed phrase', async () => {
  const cache = new Phrases();
  const decoder = vi.fn(first);
  await Promise.all([cache.commit(wav(0.3), decoder), cache.finish(wav(0.3), decoder)]);
  expect(decoder).toHaveBeenCalledTimes(1);
});
it('reopens only the final phrase when release clips a last syllable', async () => {
  const cache = new Phrases();
  await cache.commit(wav(0.4), first);
  await cache.commit(wav(0.2), async () => ({ text: 'wor', language: 'en' }), 32000);
  const final = Buffer.from(
    encodeWav(
      [
        new Float32Array(16000).fill(0.4),
        new Float32Array(16000).fill(0.2),
        new Float32Array(1600).fill(0.3),
      ],
      16000,
    ),
  );
  const decode = vi.fn(async (buf: Buffer) => ({ text: 'world', language: 'en', bytes: buf.length }));
  expect((await cache.finish(final, decode)).text).toBe('Hello world');
  expect(decode.mock.calls[0][0].length).toBe(35244);
});
it('keeps writing statistics without retaining the message', () => {
  const p = profileFrom('Hey Rahul! Thanks for the very secret launch 🚀', 'Casual');
  const work = profileFrom('Dear colleagues, please find the notes.', 'Work', 'Code.exe');
  expect(p.tone).toBe('Conversational');
  expect(p.emoji).toBe('Occasional');
  expect(JSON.stringify(p)).not.toContain('Rahul');
  expect(voiceGuide(work)).toContain('Professional');
  expect(profileFor([p, work], 'code', 'Casual')).toBe(work);
  expect(profileFor([p, work], 'notes.exe', 'Casual')).toBe(p);
  expect(profileFor([p, work], 'notes.exe', '')).toBeUndefined();
});
it.each([
  ['send fifteen thousand rupees', 'send ₹15,000'],
  ['दो लाख रुपये', '₹2,00,000'],
  ['1.5 crore rupees', '₹1,50,00,000'],
  ['pandrah hazaar rupaye', '₹15,000'],
  ['३ हजार रुपये', '₹3,000'],
  ['two hundred five rupees', 'two hundred five rupees'],
  ['ticket 25', 'ticket 25'],
])('formats %s', (a, b) => expect(indianMoney(a)).toBe(b));
it('preserves previous dictation preferences', () => {
  expect(studioSchema.parse({ mixed: true })).toMatchObject({
    mixed: true,
    fast: false,
    profiles: [],
    codeSwitch: false,
    warm: false,
  });
});
it('joins successive segments only at the expected offset', async () => {
  const cache = new Phrases();
  await cache.commit(wav(0.3), first);
  expect(await cache.commit(wav(0.5), first, 12)).toBe(false);
  expect(await cache.commit(wav(0.5), async () => ({ text: 'world', language: 'en' }), 32000)).toBe(true);
  const decoder = vi.fn(first);
  expect((await cache.finish(wav(0.3, 0.5, 0), decoder)).text).toBe('Hello world');
  expect(decoder).not.toHaveBeenCalled();
});
