import type { Settings } from '../../../packages/shared/contracts';
export type InputResult = {
  state: 'ready' | 'inserted' | 'blocked' | 'unsupported' | 'uncertain';
  caret?: number;
};
export function canStream(s: Settings) {
  const st = s.studio;
  return (
    s.onboarded &&
    st.liveTyping &&
    st.fast &&
    s.speechProvider === 'local' &&
    s.insertion === 'auto' &&
    !st.privateSession &&
    !st.confidence &&
    !st.replacements.length &&
    st.style === 'Original' &&
    !st.sites.length &&
    !st.apps.length &&
    !st.profiles.length &&
    (!s.modeConfigs[s.mode].enhance || s.enhancementProvider === 'none')
  );
}
export class LiveWriter {
  written = '';
  stopped = false;
  private queue = Promise.resolve();
  constructor(
    private caret: number,
    private send: (caret: number, text: string) => Promise<InputResult>,
    private valid: () => boolean,
  ) {}
  append(full: string) {
    this.queue = this.queue
      .then(async () => {
        if (this.stopped || !this.valid() || !full || this.written === full) return;
        if (
          !full.startsWith(this.written) ||
          /[\r\n\t]/.test(full) ||
          full.includes('\u001b') ||
          full.length > 2000
        ) {
          this.stopped = true;
          return;
        }
        const delta = full.slice(this.written.length);
        // Freeze before dispatch so an ambiguous or cancelled write cannot be retried.
        this.stopped = true;
        const result = await this.send(this.caret, delta);
        if (result.state === 'inserted' && result.caret === this.caret + delta.length) {
          this.caret = result.caret;
          this.written = full;
          this.stopped = false;
        }
      })
      .catch(() => {
        this.stopped = true;
      });
    return this.queue;
  }
  async settle() {
    await this.queue;
  }
}
