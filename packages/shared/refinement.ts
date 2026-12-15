import type { Settings, Word } from './contracts';
import { executable } from './personal';
export const editors = {
  'Microsoft Word': 'WINWORD.exe',
  Cursor: 'Cursor.exe',
  'VS Code': 'Code.exe',
  WhatsApp: 'WhatsApp.exe',
  Discord: 'Discord.exe',
  ChatGPT: 'ChatGPT.exe',
  Chrome: 'chrome.exe',
  Edge: 'msedge.exe',
  Firefox: 'firefox.exe',
};
export function directList(list: string) {
  return list
    .split(/[,;\n]/)
    .map((x) => x.trim())
    .filter(Boolean);
}
export function usesDirect(list: string, name = '') {
  return !!name && directList(list).some((x) => executable(x) === executable(name));
}
export function toggleApp(list: string, name: string) {
  const entries = directList(list);
  return (
    usesDirect(list, name) ? entries.filter((x) => executable(x) !== executable(name)) : [...entries, name]
  ).join(', ');
}
export function chooseModel(available: string[], gpu: boolean, ram: number): Settings['localModel'] {
  const order: Settings['localModel'][] =
    gpu || ram >= 12 ? ['small', 'base', 'tiny', 'medium'] : ['base', 'tiny', 'small', 'medium'];
  return order.find((m) => available.includes(m)) ?? order[0];
}
export function chooseVoice(available: string[], saved: string) {
  return saved && available.includes(saved)
    ? saved
    : (available.find((v) => v.startsWith('Kokoro · Mira')) ??
        available.find((v) => v.startsWith('Kokoro · Heart')) ??
        available.find((v) => v.startsWith('Kokoro')) ??
        available.find((v) => /Zira|Aria|Jenny/i.test(v)) ??
        available.find((v) => v.startsWith('Piper')) ??
        '');
}
// Keep user spellings ahead of built-in technical aliases. Avoid replacing
// substrings inside identifiers, addresses, or links.
const aliases: Record<string, string> = {
  'git hub': 'GitHub',
  'type script': 'TypeScript',
  'java script': 'JavaScript',
  'node js': 'Node.js',
  'next js': 'Next.js',
  'react js': 'React.js',
  'vs code': 'VS Code',
  'visual studio code': 'Visual Studio Code',
  'post gre sql': 'PostgreSQL',
  'mongo db': 'MongoDB',
  'chat gpt': 'ChatGPT',
  'use effect': 'useEffect',
  गिटहब: 'GitHub',
  'वी एस कोड': 'VS Code',
  जावास्क्रिप्ट: 'JavaScript',
  टाइपस्क्रिप्ट: 'TypeScript',
};
export function accuracyWords(settings: Settings, words: Word[]): Word[] {
  if (settings.mode === 'verbatim') return words;
  const names = (settings.studio.privateSession ? '' : settings.studio.terms)
    .split(/[,\n]/)
    .map((x) => x.trim())
    .filter((x) => x && x.length <= 80);
  const terms: Word[] = names.map((preferred) => ({
    term: preferred,
    preferred,
    category: 'name',
    notes: '',
  }));
  if (settings.mode === 'developer') {
    for (const [term, preferred] of Object.entries(aliases))
      terms.push({ term, preferred, category: 'technical', notes: '' });
  }
  return [...words, ...terms];
}
export function spokenHindi(text: string) {
  return text
    .replace(
      /\s+(फ़ुल स्टॉप|फुल स्टॉप|प्रश्न चिन्ह|क्वेश्चन मार्क|अल्पविराम|कॉमा|पूर्ण विराम|नई लाइन|नया पैराग्राफ)(?=$|[\s,.!?।])[,।.]?/gu,
      (_, k: string) =>
        ({
          'फ़ुल स्टॉप': '.',
          'फुल स्टॉप': '.',
          'प्रश्न चिन्ह': '?',
          'क्वेश्चन मार्क': '?',
          अल्पविराम: ',',
          कॉमा: ',',
          'पूर्ण विराम': '।',
          'नई लाइन': '\n',
          'नया पैराग्राफ': '\n\n',
        })[k] ?? k,
    )
    .replace(/\n +/g, '\n');
}
