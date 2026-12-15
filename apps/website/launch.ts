import { localEdit } from '../../packages/shared/logic';

const film = document.querySelector<HTMLDialogElement>('#film')!;
const video = film.querySelector('video')!;
const captions = video.addTextTrack('captions', 'English', 'en');
const cues: [number, number, string][] = [
  [0.5, 3.8, 'Friday… sorry, next Monday.'],
  [6.5, 9, 'You know the amount. You just changed the date.'],
  [9, 11.6, 'Now, get both down.'],
  [14.4, 17.4, 'Meet BolKe Type. Voice typing for Windows.'],
  [18.7, 21.2, 'For this note, I choose Smart mode.'],
  [23.6, 26.3, 'Hold the shortcut. And just speak.'],
  [27.9, 30.7, 'Pay two point five lakh rupees on Friday…'],
  [30.7, 32.8, 'Sorry, next Monday.'],
  [34.4, 37.6, '[Music builds]'],
  [39, 42.6, 'There’s the amount in digits. And the date I meant.'],
  [46.4, 49, 'English, Hindi, or a little of both.'],
  [53.4, 55.5, 'Once the model is downloaded,'],
  [55.5, 58, 'you can transcribe right on your PC.'],
  [60, 62.6, 'And pick a little company for your desk.'],
  [66, 68, 'BolKe Type. Speak your mind.'],
  [69, 71.8, '[Music fades]'],
];
if (typeof VTTCue !== 'undefined')
  for (const [start, end, line] of cues) captions.addCue(new VTTCue(start, end, line));
const watch = document.querySelector<HTMLAnchorElement>('.film-button')!;
watch.onclick = (e) => {
  if (!film.showModal || e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault();
  film.showModal();
  video.src = watch.href;
  void video.play().catch(() => {
    /* Native controls and download remain available. */
  });
};
film.onclose = () => {
  video.pause();
  video.removeAttribute('src');
  video.load();
};
const box = document.querySelector<HTMLDialogElement>('#playground')!;
for (const modal of [film, box]) {
  modal.querySelector('button')!.onclick = () => modal.close();
  modal.onclick = (e) => {
    const rect = modal.getBoundingClientRect();
    if (
      e.target === modal &&
      (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom)
    )
      modal.close();
  };
}
const input = box.querySelector('textarea')!;
const output = box.querySelector('output')!;
const language = box.querySelector('select')!;
const mic = box.querySelector<HTMLButtonElement>('#record-demo')!;
const copy = box.querySelector<HTMLButtonElement>('#copy-demo')!;
const status = box.querySelector<HTMLElement>('#mic-state')!;
type Recognizer = {
  lang: string;
  interimResults: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: (e: { results: ArrayLike<{ 0: { transcript: string } }> }) => void;
  onerror: (e: { error: string }) => void;
  onend: () => void;
  onstart: () => void;
};
type SpeechAPI = new () => Recognizer;
const browser = window as Window & { SpeechRecognition?: SpeechAPI; webkitSpeechRecognition?: SpeechAPI };
const Speech = browser.SpeechRecognition || browser.webkitSpeechRecognition;
let active: Recognizer | undefined;
let timeout = 0;
const hint = Speech
  ? 'Speak for up to 20 seconds. Try a sentence with “um”.'
  : 'Speech is unavailable in this browser. Type a sentence to try Clean mode.';
function update() {
  const text = localEdit(input.value.trim(), 'clean', []);
  output.textContent = text || 'Your cleaned text will appear here.';
  copy.disabled = !!active || !text;
}
function finish(message: string, abort = false) {
  clearTimeout(timeout);
  const previous = active;
  active = undefined;
  if (abort) previous?.abort();
  mic.classList.remove('listening');
  mic.querySelector('span')!.textContent = 'Start speaking';
  language.disabled = input.readOnly = false;
  status.textContent = message;
  update();
}
function clear() {
  input.value = '';
  finish(hint, true);
}
mic.disabled = !Speech;
document.getElementById('try-voice')!.onclick = () => {
  clear();
  box.showModal();
};
box.onclose = clear;
document.addEventListener('visibilitychange', () => {
  if (document.hidden && active) finish('Microphone stopped while the page was hidden.', true);
});
window.addEventListener('pagehide', clear);
box.querySelector<HTMLButtonElement>('#erase')!.onclick = clear;
input.oninput = () => {
  status.textContent = hint;
  update();
};
copy.onclick = async () => {
  try {
    await navigator.clipboard.writeText(output.textContent!);
    status.textContent = 'Copied.';
  } catch {
    window.getSelection()?.selectAllChildren(output);
    status.textContent = 'Text selected. Use your device’s Copy command.';
  }
};
mic.onclick = () => {
  if (!Speech) return;
  if (active) {
    status.textContent = 'Finishing…';
    const stopping = active;
    try {
      stopping.stop();
    } catch {
      finish('Stopped. Check the text below.', true);
      return;
    }
    if (active !== stopping) return;
    clearTimeout(timeout);
    timeout = window.setTimeout(() => finish('Stopped. Check the text below.', true), 3000);
    return;
  }
  const before = input.value.trim();
  if (before.length >= input.maxLength) {
    status.textContent = 'Clear some text to continue.';
    return;
  }
  try {
    const r = new Speech();
    active = r;
    r.lang = language.value;
    r.interimResults = true;
    let heard = false;
    r.onstart = () => {
      if (active === r) status.textContent = 'Listening…';
    };
    r.onresult = (e) => {
      if (active !== r) return;
      const words = Array.from(e.results, (x) => x[0].transcript)
        .join(' ')
        .trim();
      if (words) {
        heard = true;
        input.value = [before, words].filter(Boolean).join(' ').slice(0, input.maxLength);
        update();
      }
    };
    r.onerror = (e) => {
      if (active !== r) return;
      const messages: Record<string, string> = {
        'not-allowed': 'Allow microphone access in your browser settings, or type instead.',
        'audio-capture': 'Check your microphone connection and try again.',
        'no-speech': 'No speech detected. Move closer and try again.',
        network: 'The browser speech service is offline. Type below or use the Windows app.',
        'language-not-supported': 'Try another speech language or type below.',
      };
      finish(messages[e.error] || 'Speech recognition is unavailable. Try typing below.');
    };
    r.onend = () => {
      if (active === r)
        finish(
          heard ? 'Check the transcript before copying.' : 'No speech detected. Try again or type below.',
        );
    };
    input.readOnly = language.disabled = true;
    update();
    mic.classList.add('listening');
    mic.querySelector('span')!.textContent = 'Stop';
    status.textContent = 'Waiting for microphone access…';
    timeout = window.setTimeout(() => {
      if (active === r) mic.click();
    }, 20000);
    r.start();
  } catch {
    finish('Could not start dictation. Type below or try a different browser.', true);
  }
};
const installGuide = document.querySelector<HTMLDialogElement>('#install-guide')!;
document.querySelectorAll('a[download][href$=".exe"]').forEach((link) => {
  link.addEventListener('click', () => installGuide.showModal());
});
