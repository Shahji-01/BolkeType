// Match the whole utterance so discussing these words does not end the session.
export function endsConversation(heard: string) {
  const text = heard
    .toLowerCase()
    .replace(/[.,!?।…-]+/gu, ' ')
    .trim()
    .replace(/\s+/g, ' ');
  // Whisper Small can hear the initial "end" as "and" in this standalone command.
  if (text === 'and the conversation') return true;
  return /^(?:(?:hey )?(?:byte|bite|बाइट) )?(?:please )?(?:(?:end|stop|finish) (?:the |this |our )?(?:conversation|chat)|stop(?: listening)?|goodbye(?: byte)?|bye byte|bas karo|बस करो|baat band karo|बात बंद करो|conversation (?:band|khatam) karo|बातचीत खत्म करो)(?: please)?$/.test(
    text,
  );
}
