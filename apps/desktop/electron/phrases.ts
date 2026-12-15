import { createHash } from 'node:crypto';
export type SpeechResult = { text: string; language: string; uncertain?: string[]; warning?: string };
type Decode = (audio: Buffer) => Promise<SpeechResult>;
const digest = (data: Buffer) => createHash('sha256').update(data).digest('hex');
function pcm(wave: Buffer) {
  if (
    wave.length < 44 ||
    wave.toString('ascii', 0, 4) !== 'RIFF' ||
    wave.toString('ascii', 8, 16) !== 'WAVEfmt ' ||
    wave.readUInt16LE(20) !== 1 ||
    wave.readUInt16LE(22) !== 1 ||
    wave.readUInt32LE(24) !== 16000 ||
    wave.readUInt16LE(34) !== 16 ||
    wave.toString('ascii', 36, 40) !== 'data' ||
    wave.readUInt32LE(40) !== wave.length - 44 ||
    wave.length % 2
  )
    return;
  return wave.subarray(44);
}
function suffix(full: Buffer, offset: number) {
  const tail = Buffer.concat([full.subarray(0, 44), full.subarray(44 + offset)]);
  tail.writeUInt32LE(tail.length - 8, 4);
  tail.writeUInt32LE(tail.length - 44, 40);
  return tail;
}
function join(a: SpeechResult, b: SpeechResult) {
  return {
    text: [a.text, b.text].join(' ').trim(),
    language: b.language || a.language,
    uncertain: [...(a.uncertain ?? []), ...(b.uncertain ?? [])],
    warning: b.warning || a.warning,
  };
}
// One instance per recording. The full WAV remains authoritative for retries.
export class Phrases {
  private hash = createHash('sha256');
  private cache?: { length: number; hash: string; result: SpeechResult };
  private beforeLast?: { length: number; result: SpeechResult };
  private pending?: Promise<void>;
  get length() {
    return this.cache?.length ?? 0;
  }
  get preview() {
    return this.cache?.result.text ?? '';
  }
  async commit(wav: Buffer, decode: Decode, offset = 0) {
    const data = pcm(wav),
      previous = this.cache;
    if (
      !data ||
      this.pending ||
      offset !== this.length ||
      data.length < 24000 ||
      offset + data.length > 19200000
    )
      return false;
    const run = async () => {
      const result = await decode(wav);
      if (!result.text.trim()) return;
      this.beforeLast = previous;
      this.cache = {
        length: offset + data.length,
        hash: this.hash.update(data).copy().digest('hex'),
        result: previous ? join(previous.result, result) : result,
      };
    };
    this.pending = run();
    try {
      await this.pending;
      return this.length === offset + data.length;
    } finally {
      this.pending = undefined;
    }
  }
  async finish(wav: Buffer, decode: Decode) {
    await this.pending?.catch(() => undefined);
    const data = pcm(wav),
      saved = this.cache;
    if (
      !saved ||
      !data ||
      data.length < saved.length ||
      digest(data.subarray(0, saved.length)) !== saved.hash
    )
      return decode(wav);
    const rest = data.subarray(saved.length);
    // Only skip samples below the native engine's inaudible input threshold.
    let silent = true;
    for (let i = 0; i < rest.length; i += 2)
      if (Math.abs(rest.readInt16LE(i)) > 16) {
        silent = false;
        break;
      }
    if (silent) return saved.result;
    // A clipped last syllable needs context. Reopen only the last phrase,
    // keeping older text whose samples were verified by the prefix digest.
    if (rest.length < 6400 && !this.beforeLast) return decode(wav);
    try {
      const base = rest.length < 6400 ? this.beforeLast! : saved;
      const result = await decode(suffix(wav, base.length));
      if (result.text.trim()) return join(base.result, result);
    } catch (e) {
      if (e instanceof Error && e.name === 'AbortError') throw e;
    }
    return decode(wav);
  }
}
