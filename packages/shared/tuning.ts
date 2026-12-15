import type { Settings } from './contracts';
import { chooseModel } from './refinement';

export const lines = [
  'Please send the notes before lunch.',
  'Can we meet tomorrow at three?',
  'The preview is ready for review.',
  'Open my project in Visual Studio Code.',
  'I will check the changes after the call.',
];
export const hindiLines = [
  'आज शाम को बात करते हैं',
  'कल तीन बजे मीटिंग है',
  'मुझे यह फ़ाइल भेज देना',
  'आज का काम पूरा हो गया',
  'अगले हफ़्ते फिर मिलेंगे',
];
export const mixedLines = [
  'आज meeting में बात करते हैं',
  'कल project का demo है',
  'मुझे email भेज देना',
  'आज का code review पूरा हो गया',
  'लंच के बाद call करते हैं',
];
export type Trial = {
  model: Settings['localModel'];
  ms: number;
  score: number;
  seconds: number;
  peak: number;
  floor: number;
};
export function matchRate(expected: string, heard: string) {
  const tokens = (s: string) =>
    s
      .normalize('NFC')
      .toLowerCase()
      .match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
  const a = tokens(expected),
    b = tokens(heard);
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (const x of a) {
    const next = [row[0] + 1];
    b.forEach((y, i) => next.push(Math.min(row[i] + Number(x !== y), next[i] + 1, row[i + 1] + 1)));
    row = next;
  }
  return Math.round(100 * Math.max(0, 1 - row[b.length] / Math.max(1, a.length)));
}
export function recommend(trials: Trial[], available: string[], gpu: boolean, ram: number) {
  const base = chooseModel(available, gpu, ram);
  const ranked = trials
    .filter((t) => available.includes(t.model))
    .sort((a, b) => b.score - a.score || a.ms - b.ms);
  return ranked.length && ranked[0].score >= 60
    ? ranked.filter((t) => t.score >= ranked[0].score - 5).sort((a, b) => a.ms - b.ms)[0].model
    : base;
}
export function tune(trials: Trial[]) {
  const avg = (key: keyof Omit<Trial, 'model'>) =>
    trials.reduce((sum, t) => sum + t[key], 0) / Math.max(1, trials.length);
  return {
    score: Math.round(avg('score')),
    quiet: avg('peak') < 0.32,
    noisy: avg('floor') > 0.07,
    slow: avg('ms') > 800,
  };
}
export class CorrectionCounts {
  private entries = new Map<string, { session: number; count: number }>();
  add(term: string, preferred: string, session: number) {
    const key = JSON.stringify([term.toLowerCase(), preferred]);
    const last = this.entries.get(key);
    if (last?.session === session) return last.count;
    if (!last && this.entries.size >= 64) this.entries.delete(this.entries.keys().next().value!);
    const count = (last?.count ?? 0) + 1;
    this.entries.set(key, { session, count });
    return count;
  }
  clear() {
    this.entries.clear();
  }
}
export function checkRomanOutput(source: string, result: string) {
  if (/\p{Script=Devanagari}/u.test(result))
    throw Error('Byte returned Devanagari instead of Roman Hinglish. Original kept.');
  if (source.trim().toLowerCase() === result.trim().toLowerCase())
    throw Error('Byte returned the original text. Try another local model.');
  const tomorrow = /\btomorrow\b/i.test(source),
    today = /\btoday\b/i.test(source);
  if (
    (tomorrow &&
      !today &&
      (!/\b(kal|tomorrow)\b/i.test(result) || /\b(aaj|today|yesterday)\b/i.test(result))) ||
    (today && !tomorrow && (!/\b(aaj|today)\b/i.test(result) || /\b(kal|tomorrow|yesterday)\b/i.test(result)))
  )
    throw Error('Byte could not preserve the day. Original kept.');
}
