export const assistants = ['Codex', 'Cursor', 'Claude Code', 'GitHub Copilot', 'ChatGPT', 'Gemini'] as const;
export function brief(target: (typeof assistants)[number], goal: string, context: string) {
  const focus = {
    Codex: 'Inspect the repository instructions and relevant tests. Implement the smallest complete change.',
    Cursor: 'Identify affected files and existing patterns. Make focused edits in the workspace.',
    'Claude Code':
      'Read project guidance and explain the dependencies before editing. Keep changes reversible.',
    'GitHub Copilot': 'Work from the active code and adjacent tests. Include a concise patch and test cases.',
    ChatGPT: 'Explain the approach, assumptions and trade-offs. Include a worked example.',
    Gemini: 'Compare feasible approaches and give a concrete recommendation with examples.',
  };
  return [
    'Goal',
    goal.trim(),
    context.trim() ? '\nContext\n' + context.trim() : '',
    '\nApproach for ' + target,
    focus[target],
    '\nVerification',
    'Check edge cases. Report what you verified and any remaining limitations.',
  ]
    .filter(Boolean)
    .join('\n');
}
export function similarity(a: number[], b: number[]) {
  if (a.length !== b.length || !a.length) return 0;
  let x = 0,
    y = 0,
    dot = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    x += a[i] ** 2;
    y += b[i] ** 2;
  }
  return dot / Math.sqrt(x * y) || 0;
}
