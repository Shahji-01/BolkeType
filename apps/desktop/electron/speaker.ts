import { createInterface } from 'node:readline';
import { spawn, type ChildProcess } from 'node:child_process';
import path from 'node:path';
import { existsSync } from 'node:fs';
import type { Settings } from '../../../packages/shared/contracts';
import { phraseReply } from './prosody';

const piperName = 'Piper · Rohan (Hindi) + Ryan (English)';
const local = process.env.LOCALAPPDATA || '';
const previous = path.join(local, 'GupShup Likho', 'voices');
const folder = existsSync(previous) ? previous : path.join(local, 'BolKe Type', 'voices');
const python = path.join(folder, 'piper', 'Scripts', 'python.exe');
const kokoroPython = path.join(folder, 'kokoro', 'Scripts', 'python.exe');
const english = new Map([
  ['Kokoro · Mira (English)', 'mira'],
  ['Kokoro · Mira Classic (English)', 'mira-classic'],
  ['Kokoro · Sarah (English)', 'af_sarah'],
  ['Kokoro · Nova (English)', 'af_nova'],
  ['Kokoro · Heart (English)', 'af_heart'],
  ['Kokoro · Bella (English)', 'af_bella'],
]);
function kokoroInstalled() {
  return (
    path.isAbsolute(folder) &&
    [kokoroPython, path.join(folder, 'kokoro-v1.0.onnx'), path.join(folder, 'voices-v1.0.bin')].every(
      (file) => existsSync(file),
    )
  );
}
const kokoro = String.raw`
import io, json, sys, wave, winsound
from pathlib import Path
from kokoro_onnx import Kokoro
import numpy as np
root = Path(sys.prefix).parent
voice = Kokoro(str(root / 'kokoro-v1.0.onnx'), str(root / 'voices-v1.0.bin'))
# Keep the same speaker identity. Vary the delivery around the user's own
# rate and pitch. Pitch offsets are in semitones, not a change of speaker.
styles = {
    # tempo, pitch, gain, clause pause
    'steady':  (0.98,  0.00, 1.00, 0.105),
    'warm':    (0.95,  0.18, 0.98, 0.125),
    'bright':  (1.03,  0.48, 1.04, 0.090),
    'gentle':  (0.91, -0.32, 0.92, 0.155),
    'curious': (0.96,  0.26, 1.00, 0.115),
}
mira = None
def expressive(parts, speed, factor):
    audio = []
    for part in parts:
        pace, pitch, gain, clause = styles[part['tone']]
        shift = 2**(pitch/12)
        # Punctuation drives the model's local intonation. Explicit pauses
        # between phrases are added only once, after trimming each segment.
        x, rate = voice.create(part['text'], voice=mira, speed=pace*speed/(factor*shift),
                               lang='en-us', sentence_pause=0.23, clause_pause=clause)
        if not len(x):
            continue
        if shift != 1:
            x = np.interp(np.arange(0, len(x), shift), np.arange(len(x)), x).astype(np.float32)
        x = x * gain
        fade = min(int(rate*0.004), len(x)//2)
        if fade:
            ramp = np.linspace(0, 1, fade, dtype=np.float32)
            x[:fade] *= ramp
            x[-fade:] *= ramp[::-1]
        audio.append(x)
        if part['pause']:
            frames = round(rate * factor * part['pause'] / (1000 * speed**0.5))
            audio.append(np.zeros(frames, dtype=np.float32))
    if not audio:
        raise ValueError('Empty utterance')
    return np.concatenate(audio), rate
for line in sys.stdin.buffer:
    data = json.loads(line)
    factor=2**(data['pitch']/12)
    speaker = data['speaker']
    pace = 1.02
    if speaker in ('mira', 'mira-classic'):
        if mira is None:
            mira = (0.60 * voice.get_voice_style('af_sarah')
                    + 0.25 * voice.get_voice_style('af_nova')
                    + 0.15 * voice.get_voice_style('af_heart')).astype(np.float32)
        speaker = mira
        pace = 0.97
    if data.get('parts'):
        samples, rate = expressive(data['parts'], data['speed'], factor)
    else:
        samples, rate = voice.create(data['text'], voice=speaker, speed=pace*data['speed']/factor, lang='en-us')
    rate=round(rate*factor)
    buf = io.BytesIO()
    with wave.open(buf, 'wb') as wav:
        wav.setparams((1, 2, rate, 0, 'NONE', ''))
        wav.writeframes((samples.clip(-1, 1) * 32767).astype('<i2').tobytes())
    width=max(1,rate//20)
    envelope=[round(min(1.,float(np.abs(samples[i:i+width]).mean())*16),2) for i in range(0,len(samples),width)]
    print(json.dumps([round(len(samples)*1000/rate),envelope]), flush=True)
    winsound.PlaySound(buf.getvalue(), winsound.SND_MEMORY)
    del data, samples, buf, line, envelope
    print("done", flush=True)
`;
function installed() {
  return (
    path.isAbsolute(folder) &&
    existsSync(python) &&
    ['hi_IN-rohan-medium', 'en_US-ryan-medium'].every((name) =>
      ['.onnx', '.onnx.json'].every((ext) => existsSync(path.join(folder, name + ext))),
    )
  );
}
const neural = String.raw`
import io, json, sys, wave, winsound
from pathlib import Path
from piper_tts import PiperVoice, SynthesisConfig
data = json.loads(sys.stdin.buffer.read())
name = 'hi_IN-rohan-medium' if data['language'] == 'hi' else 'en_US-ryan-medium'
model = Path(sys.prefix).parent / (name + '.onnx')
voice = PiperVoice.load(str(model))
buf = io.BytesIO()
with wave.open(buf, 'wb') as wav:
    factor=2**(data['pitch']/12)
    voice.synthesize_wav(data['text'], wav, syn_config=SynthesisConfig(length_scale=factor/data['speed']))
with wave.open(io.BytesIO(buf.getvalue()), 'rb') as src:
    buf=io.BytesIO()
    with wave.open(buf,'wb') as wav:
        wav.setparams(src.getparams())
        wav.setframerate(round(src.getframerate()*factor))
        wav.writeframes(src.readframes(src.getnframes()))
        print(round(wav.getnframes()*1000/wav.getframerate()), flush=True)
winsound.PlaySound(buf.getvalue(), winsound.SND_MEMORY)
`;
const exe = path.join(
  process.env.SystemRoot || 'C:\\Windows',
  'System32',
  'WindowsPowerShell',
  'v1.0',
  'powershell.exe',
);
const setup = String.raw`
$ErrorActionPreference='Stop'
[Console]::InputEncoding=[Text.Encoding]::UTF8
[Console]::OutputEncoding=New-Object System.Text.UTF8Encoding($false)
Add-Type -AssemblyName System.Speech
$s=New-Object System.Speech.Synthesis.SpeechSynthesizer
$voices=@($s.GetInstalledVoices() | Where-Object Enabled | ForEach-Object { $_.VoiceInfo })
`;
const args = ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command'];
export function voices() {
  const local = installed() ? [piperName] : [];
  if (kokoroInstalled()) local.unshift(...english.keys());
  return new Promise<string[]>((resolve) => {
    const p = spawn(exe, [...args, setup + '$voices | ForEach-Object { $_.Name }; $s.Dispose()'], {
      windowsHide: true,
      timeout: 6000,
    });
    let out = '';
    p.stdout.setEncoding('utf8').on('data', (v) => (out += v));
    p.on('error', () => resolve(local));
    p.on('close', () => resolve([...local, ...out.trim().split(/\r?\n/).filter(Boolean)]));
  });
}
// The script is constant. Only JSON travels over stdin, never interpolated into a command.
const speak =
  setup +
  String.raw`
$data=ConvertFrom-Json -InputObject ([Console]::In.ReadToEnd())
$v=$voices | Where-Object Name -eq $data.voice | Select-Object -First 1
if(!$v){$v=$voices | Where-Object { $_.Culture.TwoLetterISOLanguageName -eq $data.language } | Select-Object -First 1}
if($v){$s.SelectVoice($v.Name)}
$s.Rate=[math]::Round(($data.speed-1)*10)
[Console]::WriteLine(0)
$s.Speak([string]$data.text)
$s.Dispose()
`;
export class Speaker {
  private queue: { text: string; settings: Settings }[] = [];
  private current?: ChildProcess;
  constructor(
    private changed: (active: boolean) => void,
    private playback: (duration: number, text: string, levels?: number[]) => void,
  ) {}
  private warm?: ChildProcess;
  private warmTimer?: ReturnType<typeof setTimeout>;
  private job?: { text: string; settings: Settings };
  private unload() {
    clearTimeout(this.warmTimer);
    const child = this.warm;
    this.warm = undefined;
    this.job = undefined;
    child?.kill();
  }
  dispose() {
    this.stop();
    this.unload();
  }
  prepare(settings: Settings) {
    if (!this.warm && settings.byteSpeak && english.has(settings.byteVoice) && kokoroInstalled()) {
      this.startWorker();
      this.warmTimer = setTimeout(() => this.unload(), 180000);
    }
  }
  private startWorker() {
    if (!this.warm) {
      const child = (this.warm = spawn(kokoroPython, ['-I', '-u', '-c', kokoro], {
        windowsHide: true,
        stdio: ['pipe', 'pipe', 'ignore'],
      }));
      const failed = () => {
        if (this.warm !== child) return;
        const job = this.job;
        this.unload();
        if (job) {
          this.current = undefined;
          this.begin(job.text, { ...job.settings, byteVoice: piperName });
        }
      };
      child.once('error', failed);
      child.once('close', failed);
      child.stdin.on('error', failed);
      createInterface({ input: child.stdout }).on('line', (line) => {
        if (this.warm !== child || !this.job) return;
        if (line === 'done') {
          this.job = undefined;
          this.current = undefined;
          clearTimeout(this.warmTimer);
          this.warmTimer = setTimeout(() => this.unload(), 180000);
          const next = this.queue.shift();
          if (next) this.begin(next.text, next.settings);
          else this.changed(false);
        } else if (line.startsWith('[')) {
          try {
            const [duration, levels] = JSON.parse(line);
            if (Number.isFinite(duration) && Array.isArray(levels))
              this.playback(duration, this.job.text, levels);
          } catch {
            /* Ignore non-protocol model output. */
          }
        }
      });
    }
    return this.warm;
  }
  private synthesize(text: string, settings: Settings, speaker: string) {
    clearTimeout(this.warmTimer);
    this.current = this.startWorker();
    this.job = { text, settings };
    this.changed(true);
    this.warmTimer = setTimeout(() => this.stop(), 120000);
    this.current.stdin!.write(
      JSON.stringify({
        text: text.slice(0, 1400),
        parts: speaker === 'mira' ? phraseReply(text.slice(0, 1400)) : undefined,
        speaker,
        speed: settings.byteSpeed,
        pitch: settings.bytePitch,
      }) + '\n',
    );
  }
  stop() {
    this.queue = [];
    if (!this.current) return;
    if (this.current === this.warm) this.unload();
    else this.current.kill();
    this.current = undefined;
    this.changed(false);
  }
  play(text: string, settings: Settings) {
    this.stop();
    this.enqueue(text, settings);
  }
  enqueue(text: string, settings: Settings) {
    if (!settings.byteSpeak || !text.trim()) return;
    if (this.current) this.queue.push({ text, settings });
    else this.begin(text, settings);
  }
  private begin(text: string, settings: Settings) {
    if (!settings.byteSpeak) return;
    const speaker = english.get(settings.byteVoice);
    const useKokoro = speaker && kokoroInstalled();
    if (useKokoro) return this.synthesize(text, settings, speaker);
    const usePiper = (speaker || settings.byteVoice === piperName) && installed();
    const child = (this.current = spawn(
      usePiper ? python : exe,
      usePiper ? ['-I', '-c', neural] : [...args, speak],
      {
        windowsHide: true,
        timeout: 120000,
        stdio: ['pipe', 'pipe', 'ignore'],
      },
    ));
    const done = (failed: boolean) => {
      if (this.current === child) {
        this.current = undefined;
        if (failed && usePiper) return this.begin(text, { ...settings, byteVoice: '' });
        const next = this.queue.shift();
        if (next) return this.begin(next.text, next.settings);
        this.changed(false);
      }
    };
    child.stdout.once('data', (chunk) => {
      if (this.current === child) this.playback(Number(chunk.toString().trim()) || 0, text);
    });
    child.once('error', () => done(true));
    child.once('close', (code, signal) => done(!signal && code !== 0));
    child.stdin.on('error', done);
    this.changed(true);
    child.stdin.end(
      JSON.stringify({
        text: text.slice(0, 1400),
        voice: settings.byteVoice,
        speaker,
        speed: settings.byteSpeed,
        pitch: settings.bytePitch,
        language: /[\u0900-\u097f]/.test(text) ? 'hi' : 'en',
      }),
      'utf8',
    );
  }
}
