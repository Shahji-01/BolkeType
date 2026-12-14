import type { State } from '../../../packages/shared/contracts';

// Frequencies are in Hz. Gentle attacks and decays prevent clicks at note boundaries.
const notes: Partial<Record<State, number[]>> = {
  RECORDING: [523, 784],
  STOPPING: [659, 440],
  COMPLETED: [784, 988, 1175],
  FAILED: [392, 294],
  CANCELLED: [330],
};
let context: AudioContext | undefined;
let cleanup: ReturnType<typeof setTimeout> | undefined;
export async function playCue(state: State) {
  const tones = notes[state];
  if (!tones) return;
  try {
    const ctx = (context ??= new AudioContext({ latencyHint: 'interactive' }));
    clearTimeout(cleanup);
    cleanup = setTimeout(() => {
      if (context === ctx) context = undefined;
      void ctx.close().catch(() => undefined);
    }, 1500);
    if (ctx.state === 'suspended') await ctx.resume();
    if (ctx !== context || ctx.state !== 'running') return;
    const start = ctx.currentTime;
    tones.forEach((frequency, i) => {
      const t = start + i * 0.075;
      const osc = ctx.createOscillator(),
        gain = ctx.createGain();
      osc.frequency.value = frequency;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.052, t + 0.009);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.145);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.15);
    });
  } catch {
    // Missing output hardware must never interrupt microphone capture.
  }
}
