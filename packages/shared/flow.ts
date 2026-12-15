export type TimedWord = { word: string; end: number };
// Keep the recent tail provisional. The next decode starts with a short overlap.
export class SpeechStream {
  private stable = '';
  private through = 0;
  append(offset: number, end: number, words: TimedWord[], fallback: string) {
    if (!words.length) return (this.stable + ' ' + fallback).trim();
    const fresh = words.filter((w) => offset + w.end > this.through + 0.07);
    const commit = fresh.filter((w) => offset + w.end <= end - 1.6);
    const visible = this.stable + fresh.map((w) => w.word).join('');
    if (commit.length) {
      this.stable += commit.map((w) => w.word).join('');
      this.through = offset + commit[commit.length - 1].end;
    }
    return visible.trim();
  }
}
export function voiceEdit(source: string, command: string) {
  const q = command.trim().replace(/[.!?।]+$/, '');
  if (/^(?:delete|remove|erase) (?:the )?last (sentence|line|word|paragraph)$/i.test(q)) {
    const text = source.trimEnd();
    if (/paragraph$/i.test(q)) {
      const sep = Array.from(text.matchAll(/\r?\n[ \t]*\r?\n/g)).at(-1);
      return sep ? text.slice(0, sep.index).trimEnd() : '';
    }
    if (/word$/i.test(q)) return text.replace(/\S+$/u, '').trimEnd();
    if (/line$/i.test(q)) return text.slice(0, Math.max(0, text.lastIndexOf('\n')));
    const split = Array.from(text.matchAll(/[.!?।]\s+|\n+/gu)).at(-1);
    return split ? text.slice(0, split.index + split[0].length).trimEnd() : '';
  }
  const occurrence = q.match(/^(?:change|replace) (?:the )?(first|second|third|last) occurrence of (.+)$/i);
  const m = /^(?:change|replace) (.{1,100}?) (?:to|with) (.{1,200})$/iu.exec(
    occurrence ? 'replace ' + occurrence[2] : q,
  );
  if (m) {
    const escaped = m[1].replace(/[.*+?^$()|[\]\\]/g, '\\$&');
    const matches = Array.from(
      source.matchAll(
        new RegExp('(?<![\\p{L}\\p{N}\\p{M}_])' + escaped + '(?![\\p{L}\\p{N}\\p{M}_])', 'giu'),
      ),
    );
    if (occurrence) {
      const which = occurrence[1].toLowerCase();
      const selected = matches.at(which === 'last' ? -1 : ['first', 'second', 'third'].indexOf(which));
      if (!selected) throw Error('That occurrence is missing from the selection.');
      return source.slice(0, selected.index) + m[2] + source.slice(selected.index + selected[0].length);
    }
    if (matches.length !== 1) throw Error('Select a passage with exactly one match.');
    const i = matches[0].index;
    return source.slice(0, i) + m[2] + source.slice(i + matches[0][0].length);
  }
  return undefined;
}
export function reviewTerms(text: string, uncertain: string[] = []) {
  const critical =
    text.match(
      /(?:₹|\$)?\d+(?:[.,:/-]\d+)*(?:\s?(?:am|pm|lakh|crore|%))?|\b(?:today|tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday|kal)\b|कल/giu,
    ) ?? [];
  return [...new Set([...uncertain.map((x) => x.trim()).filter(Boolean), ...critical])].slice(0, 32);
}
export function calendarFile(title: string, start: Date, minutes: number, notes: string, id: string) {
  if (
    !title.trim() ||
    !Number.isFinite(start.getTime()) ||
    minutes < 1 ||
    minutes > 1440 ||
    !Number.isInteger(minutes)
  )
    throw Error('Check title, date and duration.');
  const escape = (s: string) =>
    s
      .replace(/\\/g, '\\\\')
      .replace(/\r\n?|\n/g, '\\n')
      .replace(/[,;]/g, '\\$&');
  const stamp = (d: Date) =>
    d
      .toISOString()
      .replace(/[-:]/g, '')
      .replace(/\.\d+Z/, 'Z');
  const fold = (s: string) => {
    let line = '',
      out = '';
    for (const c of s) {
      if (new TextEncoder().encode(line + c).length > 74) {
        out += line + '\r\n';
        line = ' ';
      }
      line += c;
    }
    return out + line;
  };
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//BolKe Type//Studio//EN',
    'BEGIN:VEVENT',
    'UID:' + id + '@byte.local',
    'DTSTAMP:' + stamp(new Date()),
    'DTSTART:' + stamp(start),
    'DTEND:' + stamp(new Date(start.getTime() + minutes * 60000)),
    'SUMMARY:' + escape(title),
    'DESCRIPTION:' + escape(notes),
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ]
    .map(fold)
    .join('\r\n');
}
