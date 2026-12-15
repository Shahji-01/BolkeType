import { describe, it, expect } from 'vitest';
import {
  checkRomanOutput,
  CorrectionCounts,
  matchRate,
  tune,
  recommend,
  type Trial,
} from '../../../../packages/shared/tuning';
import { studioSchema } from '../../../../packages/shared/studio';
describe('Voice tuning', () => {
  const sample: Trial = { score: 92, model: 'base', ms: 400, peak: 0.15, floor: 0.08, seconds: 4 };
  it('scores word order and multilingual punctuation', () => {
    expect(matchRate('कल meeting है', 'कल MEETING है।')).toBe(100);
    expect(matchRate('before lunch', 'lunch before')).toBe(0);
    expect(matchRate('hello world', 'Hello')).toBe(50);
  });
  it('uses speed only for comparable matches on installed models', () => {
    expect(
      recommend([sample, { ...sample, score: 95, model: 'small', ms: 1200 }], ['small', 'base'], true, 16),
    ).toBe('base');
    expect(
      recommend(
        [
          { ...sample, score: 65 },
          { ...sample, score: 95, model: 'small', ms: 1200 },
        ],
        ['small', 'base'],
        true,
        16,
      ),
    ).toBe('small');
    expect(recommend([sample], ['tiny'], false, 4)).toBe('tiny');
  });
  it('tunes levels and speed', () =>
    expect(tune([sample])).toEqual({ score: 92, quiet: true, noisy: true, slow: false }));
  it('requires distinct dictations and clears the session', () => {
    const c = new CorrectionCounts();
    expect([1, 1, 2, 3].map((i) => c.add('react js', 'ReactJS', i))).toEqual([1, 1, 2, 3]);
    expect(c.add('react js', 'React', 4)).toBe(1);
    c.clear();
    expect(c.add('react js', 'ReactJS', 5)).toBe(1);
  });
  it('rejects wrong scripts and changed days', () => {
    expect(() => checkRomanOutput('Meet tomorrow', 'Aaj milte hain')).toThrow('day');
    expect(() => checkRomanOutput('Meet tomorrow', 'कल मिलते हैं')).toThrow('Devanagari');
    expect(() => checkRomanOutput('Meet tomorrow', 'Meet tomorrow')).toThrow('original');
    expect(() => checkRomanOutput('Meet tomorrow', 'Kal milte hain')).not.toThrow();
  });
  it('preserves original delivery by default', () => expect(studioSchema.parse({}).output).toBe('Original'));
});
