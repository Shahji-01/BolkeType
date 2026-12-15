import { createInterface } from 'node:readline';
import { spawn, type ChildProcess } from 'node:child_process';
import path from 'node:path';
import { existsSync } from 'node:fs';
import type { Settings } from '../../../packages/shared/contracts';

const piperName = 'Piper · Rohan (Hindi) + Ryan (English)';
const local = process.env.LOCALAPPDATA || '';
const previous = path.join(local, 'GupShup Likho', 'voices');
const folder = existsSync(previous) ? previous : path.join(local, 'BolKe Type', 'voices');
const python = path.join(folder, 'piper', 'Scripts', 'python.exe');
const kokoroPython = path.join(folder, 'kokoro', 'Scripts', 'python.exe');
const english = new Map([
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
for line in sys.stdin.buffer:
    data = json.loads(line)
    factor=2**(data['pitch']/12)
    samples, rate = voice.create(data['text'], voice=data['speaker'], speed=1.02*data['speed']/factor, lang='en-us')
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
