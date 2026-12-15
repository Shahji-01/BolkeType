import type { Settings } from './contracts';

const keys = (shortcut: string) =>
  shortcut.replace(/CommandOrControl|Control/g, 'Ctrl').replaceAll('+', ' + ');

// Resolve questions about the user's own setup locally. No network, history or model required.
export function desktopHelp(question: string, s: Settings) {
  const q = question
    .toLowerCase()
    .trim()
    .replace(/^(?:hey byte|byte|बाइट)[, ]+/, '')
    .replace(/[?.!।]+$/, '')
    .replace(/\s+/g, ' ');
  if (
    /^(?:what(?:'s| is) my (?:dictation )?shortcut|how (?:do i|to) dictate|shortcut kya hai|mera shortcut kya hai|कैसे लिखूं|मेरा शॉर्टकट क्या है)$/.test(
      q,
    )
  ) {
    return s.shortcutMode === 'hold'
      ? 'Click a text field, hold ' + keys(s.shortcut) + ' while speaking, then release.'
      : 'Click a text field, press ' + keys(s.shortcut) + ' to start, then press it again to finish.';
  }
  if (
    /^(?:where is my text|why didn.t it paste|how (?:do i|to) paste|text nahi aaya|paste kaise karu|टेक्स्ट नहीं आया)$/.test(
      q,
    )
  ) {
    return s.insertion === 'preview'
      ? 'Preview is on. Review your text in Home, or choose automatic insertion there.'
      : s.insertion === 'copy'
        ? 'Copy mode is on. Click the destination and press Ctrl + V.'
        : 'Click your destination and press ' +
          keys(s.pasteShortcut) +
          ' to paste the last result. Check Home if it’s missing.';
  }
  if (/^(?:which model am i using|what model am i using|kaunsa model hai|कौन सा मॉडल है)$/.test(q)) {
    return s.speechProvider === 'local'
      ? 'Your dictation model is Whisper ' +
          s.localModel +
          ' in ' +
          (s.studio.fast ? 'Fast' : 'Accuracy') +
          ' mode.'
      : 'Your speech provider is ' + s.speechProvider + '. Check Providers for model settings.';
  }
  if (
    /^(?:how (?:do i|to) teach you a word|remember a spelling|spelling kaise sikhaun|शब्द कैसे सिखाऊं)$/.test(q)
  ) {
    return 'Open Vocabulary and add the spelling you hear and the spelling you want. You can also edit a transcript and save a correction.';
  }
  if (/^(?:am i offline|is my dictation private|kya ye offline hai|क्या यह ऑफलाइन है)$/.test(q)) {
    return (
      (s.localOnly
        ? 'Local-only mode is on.'
        : s.speechProvider === 'local'
          ? 'Speech runs locally. Cloud features are allowed.'
          : 'Your selected speech provider receives audio.') +
      (s.studio.privateSession || !s.historyEnabled
        ? ' Dictation history is off.'
        : ' Dictation history is saved locally.')
    );
  }
}

export function microphoneIssue(error: unknown) {
  const name = error instanceof Error ? error.name : '';
  if (name === 'NotAllowedError')
    return 'Microphone permission denied. Allow desktop apps in Windows microphone privacy settings.';
  if (name === 'NotFoundError' || name === 'OverconstrainedError')
    return 'Microphone not found. Reconnect it or choose a different device.';
  if (name === 'NotReadableError') return 'Microphone is busy. Close other recording apps and try again.';
  return (
    'Microphone: ' + (error instanceof Error ? error.message : 'Could not begin recording.').slice(0, 260)
  );
}
