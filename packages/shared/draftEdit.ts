// Unambiguous, review-only edits need no model or network request.
export function editDraft(text: string, instruction: string) {
  const command = instruction
    .trim()
    .replace(/[.!?।]+$/u, '')
    .trim();
  if (
    /^(?:(?:please )?(?:remove|delete|drop) (?:the )?last sentence|(?:last sentence|aakhri sentence|आखिरी वाक्य) (?:hata do|हटा दो))$/i.test(
      command,
    )
  ) {
    const sentences = Array.from(new Intl.Segmenter('en', { granularity: 'sentence' }).segment(text));
    if (sentences.length < 2) throw Error('This draft only has one sentence. Choose a smaller edit.');
    return text.slice(0, sentences[sentences.length - 1].index).trimEnd();
  }
  const m =
    command.match(/^(?:please )?(?:replace|change) (.+?) (?:with|to) (.+)$/i) ??
    command.match(/^(.+?) (?:ki jagah|की जगह) (.+?) (?:likho|लिखो)$/i);
  if (!m) return;
  const unquote = (s: string) => s.trim().replace(/^["“](.+)["”]$/u, '$1');
  const term = unquote(m[1]),
    replacement = unquote(m[2]);
  if (!term || !replacement) return;
  const escaped = term.replace(/[.*+?^\x24{}()|[\]\\]/g, '\\$&');
  const matches = Array.from(
    text.matchAll(new RegExp('(?<![\\p{L}\\p{M}\\p{N}_])' + escaped + '(?![\\p{L}\\p{M}\\p{N}_])', 'giu')),
  );
  if (!matches.length)
    throw Error('I couldn’t find that exact phrase. Check the spelling or edit the text directly.');
  if (matches.length > 1)
    throw Error('That appears more than once. Include a few surrounding words to pick one.');
  const index = matches[0].index!;
  return text.slice(0, index) + replacement + text.slice(index + matches[0][0].length);
}
