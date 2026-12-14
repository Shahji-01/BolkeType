import { describe, expect, it } from 'vitest';
import { defaults, operations, settingsSchema } from '../../../../packages/shared/contracts';
import {
  applyVocabulary,
  DictationMachine,
  estimateCost,
  preservesProtectedText,
  systemPrompt,
  localEdit,
} from '../../../../packages/shared/logic';
import { encodeWav } from '../../src/audio';

describe('dictation state machine', () => {
  it('rejects duplicate recording and invalid completion', () => {
    const machine = new DictationMachine();
    expect(() => machine.move('COMPLETED')).toThrow();
    machine.move('INITIALIZING');
    machine.move('RECORDING');
    expect(machine.active).toBe(true);
    expect(() => machine.move('RECORDING')).toThrow();
    machine.move('CANCELLED');
    expect(machine.active).toBe(false);
    machine.move('INITIALIZING');
    machine.move('FAILED');
    machine.move('RETRYING');
    machine.move('TRANSCRIBING');
    machine.move('COMPLETED');
  });
});
describe('vocabulary and preservation', () => {
  it('keeps raw speech in Verbatim, removes fillers in Clean, and paragraphs in Smart', () => {
    const raw = 'Um, deploy React. Next check useEffect.';
    expect(localEdit(raw, 'verbatim', [])).toBe(raw);
    expect(localEdit(raw, 'clean', [])).toBe('deploy React. Next check useEffect.');
    expect(localEdit(raw, 'smart', [])).toBe('deploy React.\n\nNext check useEffect.');
    expect(localEdit('run npm install um', 'developer', [])).toBe('run npm install um');
  });
  it('matches complete Unicode-aware terms without cascading', () => {
    const words = [
      { term: 'use effect', preferred: 'useEffect', category: 'technical', notes: '' },
      { term: 'useEffect', preferred: 'changed', category: 'technical', notes: '' },
    ];
    expect(applyVocabulary('Use effect और use effects', words)).toBe('useEffect और use effects');
  });
  it('preserves identifiers, numbers, URLs and paths', () => {
    expect(
      preservesProtectedText('Update useEffect with 42 items.', 'Update use effect with 43 items.'),
    ).toBe(false);
    expect(preservesProtectedText('Open /src/app.ts', 'Open /src/main.ts')).toBe(false);
    expect(preservesProtectedText('Add 2 retries to useEffect.', 'Add 2 retries to useEffect.')).toBe(true);
  });
  it('all mode prompts preserve language and prohibit new facts', () => {
    for (const mode of ['verbatim', 'clean', 'smart', 'developer'] as const) {
      expect(systemPrompt(mode, '')).toContain('Never translate');
      expect(systemPrompt(mode, '')).toContain('Never add facts');
    }
    expect(defaults.modeConfigs.verbatim.enhance).toBe(false);
  });
});
describe('contracts and accounting', () => {
  it('rejects unknown settings, oversized audio, negative rates and injected models', () => {
    expect(settingsSchema.safeParse({ ...defaults, key: 'secret' }).success).toBe(false);
    expect(
      settingsSchema.safeParse({ ...defaults, rates: { x: { minute: -1, input: 0, output: 0 } } }).success,
    ).toBe(false);
    expect(settingsSchema.safeParse({ ...defaults, providerModels: { x: '../?token=secret' } }).success).toBe(
      false,
    );
    expect(
      operations['dictation.process'].safeParse({
        audio: new ArrayBuffer(24_000_001),
        duration: 1,
        session: 1,
      }).success,
    ).toBe(false);
  });
  it('reports unknown costs honestly and calculates configured rates', () => {
    expect(estimateCost(defaults, 'openai', 'speech', 60, 0, 0)).toBeNull();
    expect(estimateCost(defaults, 'local', 'speech', 60, 0, 0)).toBe(0);
    const configured = {
      ...defaults,
      rates: {
        'speech.openai': { minute: 0.01, input: 0, output: 0 },
        'enhancement.openai': { minute: 0, input: 2, output: 8 },
      },
    };
    expect(estimateCost(configured, 'openai', 'speech', 90, 0, 0)).toBeCloseTo(0.015);
    expect(estimateCost(configured, 'openai', 'enhancement', 0, 1000, 500)).toBeCloseTo(0.006);
  });
  it('encodes mono WAV with clipping and actual sample rate', () => {
    const data = encodeWav([new Float32Array([1, -1, 0, 2])], 16000);
    const view = new DataView(data);
    expect(view.getUint32(24, true)).toBe(16000);
    expect(view.getUint32(40, true)).toBe(8);
    expect(view.getInt16(44, true)).toBe(32767);
    expect(view.getInt16(46, true)).toBe(-32768);
    expect(view.getInt16(50, true)).toBe(32767);
  });
});
