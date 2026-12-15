import { expect, it } from 'vitest';
import { phraseReply, delivery } from '../../electron/prosody';
import { operations } from '../../../../packages/shared/contracts';

it('changes pace across a greeting and a follow-up without a trailing pause', () => {
  const plan = phraseReply("Hey, I'm Byte. What's on your mind today?");
  expect(plan.map((p) => p.tone)).toEqual(['warm', 'curious']);
  expect(plan.at(-1)?.pause).toBe(0);
  expect(plan[0].pause).toBeGreaterThan(0);
});
it('gives reassurance time to breathe without celebrating errors', () => {
  const plan = phraseReply("That sounds frustrating. Take your time… I'm here when you're ready.");
  expect(plan.map((p) => p.tone)).toEqual(['gentle', 'gentle', 'warm']);
  expect(plan[1].pause).toBeGreaterThan(plan[0].pause);
  expect(delivery('Error!')).toBe('gentle');
  expect(delivery('Nice work!')).toBe('bright');
});
it('keeps abbreviations and version numbers together and bounds inference calls', () => {
  expect(phraseReply('Dr. Singh installed v2.1. Ready?').map((x) => x.text)).toEqual([
    'Dr. Singh installed v2.1.',
    'Ready?',
  ]);
  const plan = phraseReply('Great! '.repeat(32));
  expect(plan.length).toBeLessThanOrEqual(12);
  expect(plan.map((p) => p.text).join(' ')).toBe('Great! '.repeat(32).trim());
});
it('allows only curated examples for previews', () => {
  const data = { byteVoice: 'Kokoro · Mira (English)', byteSpeed: 1, bytePitch: 0 };
  expect(operations['assistant.previewVoice'].parse(data).example).toBe('welcome');
  expect(operations['assistant.previewVoice'].safeParse({ ...data, example: 'arbitrary' }).success).toBe(
    false,
  );
});
