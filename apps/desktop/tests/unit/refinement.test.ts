import { it, expect } from 'vitest';
import { defaults, operations } from '../../../../packages/shared/contracts';
import { localEdit } from '../../../../packages/shared/logic';
import {
  accuracyWords,
  spokenHindi,
  chooseModel,
  chooseVoice,
  editors,
  toggleApp,
  usesDirect,
} from '../../../../packages/shared/refinement';
it('preserves Indian names, explicit aliases and code terms without changing addresses', () => {
  const s = structuredClone(defaults);
  s.mode = 'developer';
  s.studio.terms = 'Rishabh, Abhinav';
  const words = accuracyWords(s, [
    { term: 'ऋषभ', preferred: 'Rishabh', category: 'name', notes: '' },
    { term: 'git hub', preferred: 'GH', category: 'technical', notes: '' },
  ]);
  expect(localEdit('ऋषभ ने git hub पर type script और वी एस कोड लिखा', s.mode, words)).toBe(
    'Rishabh ने GH पर TypeScript और VS Code लिखा',
  );
  expect(
    localEdit(
      'rishabh, abhinav https://site/rishabh rishabh@work.io use effect my_use effect ऋषभा',
      s.mode,
      words,
    ),
  ).toBe('Rishabh, Abhinav https://site/rishabh rishabh@work.io useEffect my_use effect ऋषभा');
  expect(localEdit('use effect', 'verbatim', words)).toBe('use effect');
});
it('formats explicit Hindi punctuation and new lines', () => {
  expect(spokenHindi('नमस्ते कॉमा अभि नई लाइन क्या हाल है प्रश्न चिन्ह।')).toBe('नमस्ते, अभि\nक्या हाल है?');
});
it('prefers installed multilingual weights and an installed English voice', () => {
  expect(chooseModel(['base'], true, 16)).toBe('base');
  expect(chooseModel([], false, 8)).toBe('base');
  expect(chooseModel([], true, 8)).toBe('small');
  expect(chooseVoice(['Kokoro · Heart (English)'], '')).toContain('Heart');
  const voices = ['Kokoro · Heart (English)', 'Kokoro · Mira (English)'];
  expect(chooseVoice(voices, '')).toBe(voices[1]);
  expect(chooseVoice(voices, voices[0])).toBe(voices[0]);
  expect(chooseVoice([], 'missing')).toBe('');
});
it('limits voice previews to voice, pitch and speed settings', () => {
  const schema = operations['assistant.previewVoice'];
  const sample = { byteVoice: 'Kokoro · Mira (English)', bytePitch: 0, byteSpeed: 1 };
  expect(schema.safeParse(sample).success).toBe(true);
  expect(schema.safeParse({ ...sample, byteSpeed: 4 }).success).toBe(false);
  expect(schema.safeParse({ ...sample, text: 'arbitrary text' }).success).toBe(false);
});
it.each(Object.entries(editors))('toggles %s without affecting custom app rules', (_, exe) => {
  const on = toggleApp('mine.exe', exe);
  expect(usesDirect(on, exe.toUpperCase())).toBe(true);
  expect(toggleApp(on, exe.slice(0, -4))).toBe('mine.exe');
  expect(usesDirect(on, 'other.exe')).toBe(false);
});
