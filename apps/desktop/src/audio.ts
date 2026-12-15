import type { Settings } from '../../../packages/shared/contracts';

export function encodeWav(chunks: Float32Array[], rate: number): ArrayBuffer {
  const count = chunks.reduce((n, chunk) => n + chunk.length, 0);
  const buffer = new ArrayBuffer(44 + count * 2);
  const view = new DataView(buffer);
  const write = (offset: number, value: string) => {
    for (let i = 0; i < value.length; i++) view.setUint8(offset + i, value.charCodeAt(i));
  };
  write(0, 'RIFF');
  view.setUint32(4, 36 + count * 2, true);
  write(8, 'WAVE');
  write(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  write(36, 'data');
  view.setUint32(40, count * 2, true);
  let offset = 44;
  for (const chunk of chunks)
    for (const sample of chunk) {
      const s = Math.max(-1, Math.min(1, sample));
      view.setInt16(offset, s * (s < 0 ? 32768 : 32767), true);
      offset += 2;
    }
  return buffer;
}
// Hands-free uses every worklet block, independently of the slower UI meter.
export class ConversationInput {
  private floor = 0;
  private voiced = 0;
  private peak = 0;
  heard = false;
  observe(rms: number, seconds: number) {
    this.peak = Math.max(this.peak, rms);
    const active = rms >= Math.max(0.0015, Math.min(0.016, this.floor * 2.4));
    if (active) {
      this.voiced += seconds;
      if (this.voiced >= 0.04) this.heard = true;
    } else {
      this.voiced = Math.max(0, this.voiced - seconds * 0.25);
    }
    // Follow steady background sound, but freeze the baseline during speech.
    if (!this.heard || !active) this.floor += (rms - this.floor) * Math.min(1, seconds * 3);
    return active;
  }
  get gain() {
    return Math.max(1, Math.min(16, 0.055 / Math.max(this.peak, 0.001)));
  }
}
export class Recorder {
  private stream?: MediaStream;
  private context?: AudioContext;
  private worklet?: AudioWorkletNode;
  private chunks: Float32Array[] = [];
  private samples = 0;
  private generation = 0;
  private silence = 0;
  private spoken = false;
  private stopping = false;
  async start(
    settings: Settings,
    update: (level: number, duration: number) => void,
    autoStop: (disconnected: boolean) => void,
    echoCancellation = false,
    conversation?: ConversationInput,
  ) {
    void this.cancel();
    const limit =
      settings.studio.extended && settings.localOnly && settings.speechProvider === 'local' ? 600 : 180;
    const generation = ++this.generation;
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        deviceId: settings.microphone ? { exact: settings.microphone } : undefined,
        channelCount: 1,
        noiseSuppression: settings.noiseSuppression,
        echoCancellation,
        autoGainControl: settings.studio.quiet,
      },
      video: false,
    });
    if (generation !== this.generation) {
      stream.getTracks().forEach((t) => t.stop());
      return false;
    }
    this.stream = stream;
    this.stopping = false;
    stream.getAudioTracks()[0].onended = () => {
      if (generation === this.generation && !this.stopping) {
        this.stopping = true;
        autoStop(true);
      }
    };
    try {
      const context = new AudioContext({ sampleRate: 16000 });
      this.context = context;
      await context.audioWorklet.addModule(
        new URL('recorder-worklet.js', window.location.href.split('#')[0]).href,
      );
      if (generation !== this.generation || this.stopping) {
        if (generation === this.generation) void this.cancel();
        return false;
      }
      const node = new AudioWorkletNode(context, 'gupshup-capture');
      this.worklet = node;
      this.chunks = [];
      this.samples = 0;
      this.silence = 0;
      this.spoken = false;
      this.stopping = false;
      node.port.onmessage = (event: MessageEvent<Float32Array>) => {
        if (this.stopping || generation !== this.generation) return;
        const chunk = event.data.subarray(0, limit * context.sampleRate - this.samples);
        this.chunks.push(chunk);
        this.samples += chunk.length;
        let energy = 0;
        for (const value of chunk) energy += value * value;
        const rms = Math.sqrt(energy / chunk.length);
        const seconds = chunk.length / context.sampleRate;
        if (
          conversation ? conversation.observe(rms, seconds) : rms > (settings.studio.quiet ? 0.007 : 0.015)
        ) {
          this.silence = 0;
          this.spoken = true;
        } else this.silence += seconds;
        if (this.samples % 2048 < chunk.length)
          update(Math.min(1, rms * 8), this.samples / context.sampleRate);
        if (
          this.samples / context.sampleRate >= limit ||
          (settings.silenceStop > 0 && this.spoken && this.silence >= settings.silenceStop)
        ) {
          this.stopping = true;
          autoStop(false);
        }
      };
      const source = context.createMediaStreamSource(stream);
      source.connect(node);
      const mute = context.createGain();
      mute.gain.value = 0;
      node.connect(mute);
      mute.connect(context.destination);
      await context.resume();
      if (this.stopping && generation === this.generation) void this.cancel();
      return generation === this.generation;
    } catch (error) {
      if (generation !== this.generation) return false;
      await this.cancel();
      throw error;
    }
  }
  piece(index: number) {
    return {
      audio: encodeWav(this.chunks.slice(index), this.context?.sampleRate ?? 16000),
      next: this.chunks.length,
    };
  }
  get pause() {
    return this.spoken ? this.silence : 0;
  }
  preview(seconds = 10) {
    const rate = this.context?.sampleRate ?? 16000;
    let n = 0,
      i = this.chunks.length;
    while (i > 0 && n < rate * seconds) n += this.chunks[--i].length;
    return encodeWav(this.chunks.slice(i), rate);
  }
  drain() {
    const rate = this.context?.sampleRate ?? 16000;
    const audio = encodeWav(this.chunks, rate);
    this.chunks = [];
    this.samples = 0;
    return audio;
  }
  async stop(gain = 1) {
    this.stopping = true;
    const rate = this.context?.sampleRate ?? 16000;
    if (gain > 1) for (const chunk of this.chunks) for (let i = 0; i < chunk.length; i++) chunk[i] *= gain;
    const audio = encodeWav(this.chunks, rate);
    const duration = this.samples / rate;
    void this.cancel();
    return { audio, duration };
  }
  async cancel() {
    this.generation++;
    this.stopping = true;
    this.worklet?.disconnect();
    this.worklet = undefined;
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = undefined;
    const context = this.context;
    this.context = undefined;
    this.chunks = [];
    this.samples = 0;
    if (context && context.state !== 'closed') await context.close().catch(() => undefined);
  }
}
