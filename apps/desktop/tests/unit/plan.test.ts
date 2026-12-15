import { it, expect } from 'vitest';
import { planSteps, stopPhrase } from '../../electron/plan';
import { parseIntent } from '../../electron/intents';
it.each([
  ['Open VS Code, then create a Python file called demo', 2],
  ['गूगल खोलो फिर यूट्यूब खोलो', 2],
  ['Open Google then delete everything', 0],
  ['Open Google then open Google then open Google then open Google then open Google then open Google', 0],
  ['Explain: open Google then open YouTube', 1],
  ['Open WhatsApp and send a message to Rahul saying hi then open Google', 1],
  ['Search for tea then open YouTube', 1],
] as const)('plans %s', (phrase, n) => expect(planSteps(phrase)).toHaveLength(n));
it.each(['Hey Byte, stop!', 'हे बाइट रुको', 'Hey Bite bas'])('interrupts with %s', (p) =>
  expect(stopPhrase(p)).toBe(true),
);
it.each(['stop', 'Hey Byte open Google', 'Hey Byte stop then send an email'])(
  'ignores %s during speech',
  (p) => expect(stopPhrase(p)).toBe(false),
);
it.each(['ओपन वी एस कोड', 'वीएसकोड खोल दो', 'VS Code khol dena'])('recognizes %s', (p) =>
  expect(parseIntent(p)).toEqual({ kind: 'open', app: 'code' }),
);
