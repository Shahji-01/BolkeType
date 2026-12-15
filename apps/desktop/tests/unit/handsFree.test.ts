import { it, expect } from 'vitest';
import { endsConversation } from '../../../../packages/shared/handsFree';
import { ConversationInput } from '../../src/audio';

it('detects quiet speech between meter updates and applies bounded gain', () => {
  const input = new ConversationInput();
  for (let i = 0; i < 16; i++) input.observe(i >= 4 && i < 12 ? 0.003 : 0, 0.008);
  expect(input.heard).toBe(true);
  expect(input.gain).toBeGreaterThan(1);
  expect(input.gain).toBeLessThanOrEqual(16);
  expect(input.observe(0, 0.008)).toBe(false);
});
it('ignores near silence and an isolated click, and leaves loud input unamplified', () => {
  const input = new ConversationInput();
  for (let i = 0; i < 1400; i++) input.observe(i === 17 ? 0.3 : 0.0001, 0.008);
  expect(input.heard).toBe(false);
  expect(input.gain).toBe(1);
});
it('recognizes explicit hands-free exit requests', () => {
  for (const s of [
    'End the conversation.',
    'and the conversation.',
    'Hey Byte, end this conversation!',
    'please stop listening',
    'Bas karo',
    'बस करो।',
    'Bye Byte',
    'बातचीत खत्म करो',
  ])
    expect(endsConversation(s)).toBe(true);
});
it('keeps ordinary questions and quoted phrases in chat', () => {
  for (const s of [
    'how do I end the conversation?',
    'Summarize the notes and the conversation.',
    'do not stop listening',
    'send goodbye byte',
    'talk about the conversation',
  ])
    expect(endsConversation(s)).toBe(false);
});
