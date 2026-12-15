export function formatSpeech(input: string) {
  const token =
    '(?:[0-9]+(?::[0-9]+)?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|monday|tuesday|wednesday|thursday|friday|saturday|sunday)';
  const days =
    '(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|सोमवार|मंगलवार|बुधवार|गुरुवार|शुक्रवार|शनिवार|रविवार|somvar|mangalvar|budhvar|guruwar|shukravar|shanivar|ravivar)';
  const time = '(?:[0-9०-९]{1,2}(?::[0-9०-९]{2})?(?:\\s?(?:am|pm|बजे|baje))?)';
  const fix =
    '[, .…।—-]+(?:actually|sorry|no wait|i mean|nahi(?: nahi)?|nahin|नहीं|सॉरी|मेरा मतलब)[, .…।—-]+(?:make (?:it|that) )?';
  const revise = (t: string) =>
    new RegExp('(?<![\\p{L}\\p{M}\\d_])' + t + fix + '(' + t + ')(?![\\p{L}\\p{M}\\d_])', 'giu');
  const value = input
    .replace(revise(days), '$1')
    .replace(revise(time), '$1')
    .replace(/\bon (\w+day)[, ]+(sorry|actually|i mean|nahi)[, ]+((?:next|this) \w+day)\b/gi, '$3')
    .replace(
      /\b(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)[, ]+(?:sorry|actually|i mean|nahi|nahi nahi)[, ]+((?:next |this )?(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday))\b/gi,
      '$1',
    )
    .replace(
      /\b(?:rupees|inr)\s+(\d{1,8}(?:\.\d{1,2})?)\s+(lakh|lac|crore)s?\b|\b(\d{1,8}(?:\.\d{1,2})?)\s+(lakh|lac|crore)s?\s+rupees\b/gi,
      (_, a, b, c, d) =>
        '₹' +
        (Math.round(Number(a || c) * 100) * (/^crore/i.test(b || d) ? 100000 : 1000)).toLocaleString('en-IN'),
    )
    .replace(
      new RegExp(
        '\\b' +
          token +
          '[, .…]+(?:actually|sorry|no wait|i mean)[, ]+(?:make (?:it|that) )?(' +
          token +
          ')\\b',
        'gi',
      ),
      '$1',
    )
    .replace(/\s*\bnew paragraph\b[, ]*/gi, '\n\n')
    .replace(/\s*\bnew line\b[, ]*/gi, '\n')
    .replace(/\s+comma\b/gi, ',')
    .replace(/\s+question mark\b/gi, '?')
    .replace(/\s+full stop\b/gi, '.')
    .replace(/\b(?:rupees|inr) (\d+(?:\.\d+)?)\b/gi, (_, n: string) => {
      const [whole, fraction] = n.split('.');
      return '₹' + BigInt(whole).toLocaleString('en-IN') + (fraction ? '.' + fraction : '');
    })
    .replace(/\s*(?:bullet point|next bullet)\s+/gi, '\n• ')
    .trim();
  if (/^numbered list\b/i.test(value))
    return value
      .replace(/^numbered list[:, ]*/i, '')
      .split(/\s+next item\s+/i)
      .map((v, i) => i + 1 + '. ' + v)
      .join('\n');
  return value;
}
