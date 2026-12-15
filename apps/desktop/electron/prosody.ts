// Only the spoken copy is phrased. Keep captions and editable text verbatim.
const sentences = new Intl.Segmenter('en', { granularity: 'sentence' });
type Tone = 'warm' | 'bright' | 'gentle' | 'curious' | 'steady';
export function delivery(text: string): Tone {
  if (
    /\b(sorry|tough|frustrating|hard day|take your time|no rush|feel better|worried|no worries|afraid|couldn['’]t|failed|error|trouble|unfortunately)\b/i.test(
      text,
    )
  )
    return 'gentle';
  if (/\?["'”’)]*$/.test(text)) return 'curious';
  if (
    /^(great news|nice work|well done|congrats|congratulations|perfect|awesome|you did it|that worked|amazing|we did it)\b/i.test(
      text,
    )
  )
    return 'bright';
  if (
    /^(hey|hi|hello|thank you|thanks|of course|sure|i['’]m here|i['’]ve got you|happy to help)\b/i.test(text)
  )
    return 'warm';
  return 'steady';
}
export function phraseReply(text: string) {
  const spoken = text
    .replace(/\*\*([^*\n]+)\*\*/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
  const chunks: string[] = [];
  for (const { segment } of sentences.segment(spoken)) {
    for (const part of segment.split(/(?<=…|\.{3})\s+|\s+[—–]\s+/u)) {
      const phrase = part.trim();
      if (!phrase) continue;
      const last = chunks.at(-1);
      // Avoid making a separate inference for every item in a long list.
      if (
        last &&
        (chunks.length >= 12 ||
          /\b(?:Mr|Ms|Mrs|Dr|Prof|Sr|Jr|vs|e\.g|i\.e)\.$/i.test(last) ||
          /^\d+\.$/.test(last) ||
          !/[\p{L}\p{N}]/u.test(phrase))
      )
        chunks[chunks.length - 1] += ' ' + phrase;
      else chunks.push(phrase);
    }
  }
  return chunks.map((part, index) => {
    const tone = delivery(part);
    const pause =
      index === chunks.length - 1
        ? 0
        : /(?:…|\.{3})$/.test(part)
          ? 410
          : tone === 'gentle'
            ? 330
            : tone === 'curious'
              ? 300
              : part.length < 14
                ? 165
                : /[.!]$/.test(part)
                  ? 245
                  : 185;
    return { text: part, tone, pause };
  });
}
