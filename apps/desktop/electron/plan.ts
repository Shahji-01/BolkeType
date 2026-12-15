import { parseIntent } from './intents';

// Split commands only at explicit transitions. Dictated content stays opaque.
export function planSteps(input: string, contacts = '') {
  const single = [input];
  if (
    /^(?:remember|yaad rakho|याद रखो|summari[sz]e|explain|remind|search|सर्च|google (?!kholo)|(?:send|write|compose|draft|message|text|email|msg)\b)/i.test(
      input.trim(),
    ) ||
    /[\n"“”]/.test(input)
  )
    return single;
  if (
    parseIntent(input, contacts).kind === 'draft' &&
    !/\bthen\b|\bphir\b|फिर/i.test(input.split(/message|saying|msg|email|मैसेज/i)[0])
  )
    return single;
  const parts = input.split(
    /\s*[,।.]?\s+(?:and then|then|aur phir|phir|फिर|और फिर|and(?=\s+(?:open|search|create|make|move|rename|launch|pause|play|send|write)\b)|aur|और)[, ]+\s*/i,
  );
  if (parts.length === 1) return single;
  const steps: string[] = [];
  let cursor = 0;
  for (let i = 0; i < parts.length; i++) {
    const offset = input.indexOf(parts[i], cursor);
    cursor = offset + parts[i].length;
    const part = parts[i].trim();
    const action = parseIntent(part, contacts);
    if (['draft', 'search', 'remind', 'summary', 'explain'].includes(action.kind)) {
      if (!i) return single;
      steps.push(input.slice(offset).trim());
      break;
    }
    if (
      !i &&
      !['open', 'file', 'folder', 'rename', 'move', 'media', 'volume', 'installed'].includes(action.kind)
    )
      return single;
    if (!['open', 'file', 'folder', 'rename', 'move', 'media', 'volume'].includes(action.kind)) return [];
    steps.push(part);
  }
  return steps.length <= 5 ? steps : [];
}
export function stopPhrase(text: string) {
  return /^(?:hey[,\s]+(?:byte|bite)|हे[,\s]+बाइट)[ ,.!?।]+(?:stop|pause|quiet|बस|रुको|चुप|रुक जाओ|bas|ruko)[ .!?।]*$/i.test(
    text.trim(),
  );
}
