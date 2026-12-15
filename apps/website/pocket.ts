import { pair } from '../../packages/shared/pair';
import { encodeWav } from '../desktop/src/audio';
import { encryptVoice, encryptNote, decryptNote, downloadNote } from '../../packages/shared/transfer';
const input = document.querySelector('textarea')!,
  pass = document.querySelector<HTMLInputElement>('#pass')!,
  status = document.querySelector('output')!,
  file = document.querySelector<HTMLInputElement>('#file')!;
async function execute(fn: () => Promise<void>) {
  try {
    await fn();
    pass.value = '';
    status.textContent = 'Done. Clear your text before leaving this device.';
  } catch (e) {
    status.textContent = e instanceof Error ? e.message : 'Could not process note.';
  }
}
document
  .querySelector('#save')!
  .addEventListener(
    'click',
    () => void execute(async () => downloadNote(await encryptNote(pass.value, input.value))),
  );
file.onchange = () =>
  void execute(async () => {
    const item = file.files?.[0];
    file.value = '';
    if (item) {
      const text = await decryptNote(pass.value, item);
      if (!input.value || confirm('Replace the current text?')) input.value = text;
    }
  });
document.querySelector('#clear')!.addEventListener('click', () => {
  resetAudio();
  input.value = '';
  pass.value = '';
  status.textContent = 'Cleared.';
});
const mic = document.querySelector<HTMLButtonElement>('#record')!,
  clip = document.querySelector<HTMLButtonElement>('#clip')!;
let recording: MediaRecorder | undefined,
  wav: ArrayBuffer | undefined,
  epoch = 0,
  timeout: number | undefined;
function resetAudio() {
  epoch++;
  clearTimeout(timeout);
  recording?.stream.getTracks().forEach((t) => t.stop());
  recording = undefined;
  wav = undefined;
  clip.disabled = true;
  mic.disabled = false;
  mic.textContent = 'Record voice';
}
mic.onclick = async () => {
  if (recording?.state === 'recording') {
    mic.disabled = true;
    recording.stop();
    return;
  }
  if (wav && !confirm('Discard the current recording?')) return;
  resetAudio();
  const id = epoch;
  mic.disabled = true;
  let stream: MediaStream | undefined;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    if (epoch !== id) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }
    const recorder = (recording = new MediaRecorder(stream));
    const chunks: Blob[] = [];
    recorder.ondataavailable = (e) => {
      if (epoch === id) chunks.push(e.data);
    };
    recorder.onstop = async () => {
      recorder.stream.getTracks().forEach((t) => t.stop());
      if (id !== epoch) return;
      clearTimeout(timeout);
      mic.disabled = true;
      try {
        const context = new OfflineAudioContext(1, 1, 16000);
        const decoded = await context.decodeAudioData(await new Blob(chunks).arrayBuffer());
        if (id !== epoch) return;
        wav = encodeWav([decoded.getChannelData(0).subarray(0, 720000)], 16000);
        clip.disabled = false;
        mic.disabled = false;
        mic.textContent = 'Record again';
        status.textContent = 'Voice ready. Enter your passphrase and choose Encrypt voice.';
      } catch {
        resetAudio();
        status.textContent = 'Unable to decode recording in this browser.';
      }
    };
    recorder.start();
    mic.disabled = false;
    mic.textContent = 'Stop recording';
    status.textContent = 'Recording on this device…';
    timeout = window.setTimeout(() => {
      if (recorder.state === 'recording') recorder.stop();
    }, 45000);
  } catch {
    stream?.getTracks().forEach((t) => t.stop());
    if (id === epoch) {
      resetAudio();
      status.textContent = 'Check microphone permission and browser support.';
    }
  }
};
clip.onclick = () =>
  void execute(async () => {
    if (!wav) throw Error('Record a clip first.');
    const id = epoch;
    const file = await encryptVoice(pass.value, wav);
    if (id === epoch) downloadNote(file);
  });
window.addEventListener('pagehide', resetAudio);
document.addEventListener('visibilitychange', () => {
  if (document.hidden && recording?.state === 'recording') recording.stop();
});
const pairing = document.querySelector<HTMLElement>('#pair')!;
function mount() {
  return pair(
    pairing,
    () => input.value,
    (data) => {
      if (
        typeof data === 'string' &&
        (!input.value || confirm('Replace your current note with the paired text?'))
      )
        input.value = data;
    },
    () => wav,
  );
}
let dispose = mount();
document.querySelector('#clear')!.addEventListener('click', () => {
  dispose();
  dispose = mount();
});
