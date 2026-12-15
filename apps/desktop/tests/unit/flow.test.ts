import { test, expect } from 'vitest';
import { SpeechStream, voiceEdit, calendarFile, reviewTerms } from '../../../../packages/shared/flow';
import { formatSpeech, studioSchema } from '../../../../packages/shared/studio';
import { decryptVoice, encryptVoice } from '../../../../packages/shared/transfer';
test('commits stable words and revises the tail once', () => {
  const s = new SpeechStream();
  expect(
    s.append(
      0,
      4,
      [
        { word: ' one', end: 1 },
        { word: ' too', end: 3 },
      ],
      '',
    ),
  ).toBe('one too');
  expect(
    s.append(
      0,
      6,
      [
        { word: ' one', end: 1 },
        { word: ' two', end: 3 },
        { word: ' three', end: 5 },
      ],
      '',
    ),
  ).toBe('one two three');
  expect(
    s.append(
      2,
      9,
      [
        { word: ' two', end: 1 },
        { word: ' three', end: 3 },
      ],
      '',
    ),
  ).toBe('one two three');
});
test('edits only exact unambiguous matches', () => {
  expect(voiceEdit('Dear Sharma.', 'Change Sharma to Verma.')).toBe('Dear Verma.');
  expect(() => voiceEdit('Sam Sam', 'change Sam to John')).toThrow();
  expect(() => voiceEdit('Sample', 'change Sam to John')).toThrow();
  expect(voiceEdit('Hello. Try again.', 'delete the last sentence')).toBe('Hello.');
  expect(voiceEdit('नमस्ते। ठीक है।', 'remove last sentence')).toBe('नमस्ते।');
  expect(voiceEdit('a\nb', 'remove last line')).toBe('a');
});
test('indian currency and correction', () => {
  expect(formatSpeech('pay 2.5 lakh rupees on Friday, sorry next Monday')).toBe('pay ₹2,50,000 next Monday');
  expect(formatSpeech('INR 3 crore')).toBe('₹3,00,00,000');
  expect(reviewTerms('pay ₹2,50,000 tomorrow', ['Sharma'])).toEqual(['Sharma', '₹2,50,000', 'tomorrow']);
});
test('private by default', () => {
  expect(studioSchema.parse({})).toMatchObject({ nearby: false, recover: false, confidence: false });
});
test('calendar export uses UTC, folds unicode and escapes fields', () => {
  const s = calendarFile(
    'नाम'.repeat(33) + '\r\nATTENDEE:me',
    new Date('2026-12-14T13:00:00+05:30'),
    30,
    '',
    'test',
  );
  expect(s).toContain('DTEND:20261214T080000Z');
  expect(s).not.toContain('\r\nATTENDEE');
  for (const line of s.split('\r\n')) expect(Buffer.byteLength(line)).toBeLessThanOrEqual(75);
});
test('Pocket voice round trip and authentication', async () => {
  const buf = new ArrayBuffer(9000);
  const file = await encryptVoice('sample passphrase', buf);
  expect(await decryptVoice('sample passphrase', file)).toEqual(buf);
  await expect(decryptVoice('wrong passphrase', file)).rejects.toThrow();
});
