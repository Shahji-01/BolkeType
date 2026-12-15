import { describe, it, expect } from 'vitest';
import {
  formatSpeech,
  correction,
  identifier,
  developerSpeech,
  resolveStyle,
  snippet,
  studioSchema,
} from '../../../../packages/shared/studio';
describe('Studio', () => {
  it('keeps original defaults', () => {
    const s = studioSchema.parse({});
    expect(s.live || s.learn || s.invisible).toBe(false);
    expect(resolveStyle(s)).toBe('Original');
  });
  it('backtracks times and days', () =>
    expect(formatSpeech('Meet Monday, actually Tuesday at five, actually make it six.')).toBe(
      'Meet Tuesday at six.',
    ));
  it('formats list instructions', () =>
    expect(formatSpeech('Numbered list: milk next item tea')).toBe('1. milk\n2. tea'));
  it('formats rupees', () => expect(formatSpeech('INR 100000')).toBe('₹1,00,000'));
  it('applies app styles to exact executables', () => {
    const s = studioSchema.parse({ apps: [{ app: 'Code', style: 'Developer prompt' }] });
    expect(resolveStyle(s, 'code.exe')).toBe('Developer prompt');
    expect(resolveStyle(s, 'Decode.exe')).toBe('Original');
  });
  it('expands only the full cue', () => {
    const s = studioSchema.parse({ replacements: [{ cue: 'intro', text: 'Welcome' }] });
    expect(snippet('Intro.', s)).toBe('Welcome');
    expect(snippet('Read intro', s)).toBeUndefined();
  });
  it('avoids learning private numbers and rephrasing', () => {
    expect(correction('Hi Neel', 'Hi Neil')?.preferred).toBe('Neil');
    expect(correction('id 123', 'id 987')).toBeUndefined();
    expect(correction('Hi', 'Hey there')).toBeUndefined();
  });
  it('formats identifiers', () => {
    expect(identifier('getUser Name', 'snake_case')).toBe('get_user_name');
    expect(developerSpeech('camel case get user id')).toBe('getUserId');
  });
  it('rejects unbounded routines', () =>
    expect(
      studioSchema.safeParse({ routines: [{ name: 'Loop', steps: Array(6).fill('Open Google') }] }).success,
    ).toBe(false));
});
import { prepareSource, validateRewrite, voiceStyle } from '../../../../packages/shared/studio';
it('protects future deadlines without guessing ambiguous kal', () => {
  const s = 'Kal 5 PM tak project complete kar dena.';
  expect(prepareSource(s, 'Professional English')).toContain('tomorrow');
  expect(prepareSource('Kal hum mile', 'Professional English')).toBe('Kal hum mile');
  expect(() => validateRewrite(s, 'Please finish today by 5 PM', 'Professional English')).toThrow();
  expect(() => validateRewrite(s, 'Finish tomorrow by 5 AM', 'Professional English')).toThrow();
  expect(() => validateRewrite(s, 'Finish tomorrow by 5:00 PM', 'Professional English')).not.toThrow();
  expect(formatSpeech('rupees 100000.50')).toBe('₹1,00,000.50');
});
it('accepts explicit voice edits only', () => {
  expect(voiceStyle('Make this professional.')).toBe('Professional English');
  expect(voiceStyle('Send make this professional')).toBeUndefined();
});
