import { formatSpeech } from '../../packages/shared/formatSpeech';
import { localEdit } from '../../packages/shared/logic';
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const tour = document.querySelector<HTMLElement>('#studio-tour')!;
const tiles = Array.from(tour.querySelectorAll('article'));
const nav = tour.querySelector<HTMLElement>('.tour-nav')!;
const toggle = nav.querySelector<HTMLButtonElement>('.tour-play')!;
const controls = Array.from(nav.querySelectorAll<HTMLButtonElement>('button:not(.tour-play)'));
let current = 0,
  paused = motion.matches,
  visible = false,
  timer = 0;
let progress: Animation | undefined;
function schedule() {
  clearTimeout(timer);
  progress?.cancel();
  toggle.textContent = paused ? '▶' : 'Ⅱ';
  toggle.setAttribute('aria-label', paused ? 'Play tour' : 'Pause tour');
  if (paused || !visible || document.hidden) return;
  if (!motion.matches)
    progress = controls[current]
      .querySelector('i')!
      .animate([{ scale: '0 1' }, { scale: '1 1' }], { duration: 7800 });
  timer = window.setTimeout(() => display((current + 1) % tiles.length), 7800);
}
function display(i: number) {
  current = i;
  tiles.forEach((tile, j) => {
    tile.inert = i !== j;
    tile.classList.toggle('showing', i === j);
    controls[j].setAttribute('aria-pressed', String(i === j));
  });
  schedule();
}
controls.forEach((button, i) => {
  button.appendChild(document.createElement('i'));
  button.onclick = () => {
    paused = true;
    display(i);
  };
});
toggle.onclick = () => {
  paused = !paused;
  schedule();
};
tour.querySelector('.tiles')!.addEventListener('focusin', () => {
  paused = true;
  schedule();
});
nav.hidden = false;
tour.classList.add('enhanced');
display(0);
new IntersectionObserver(
  ([entry]) => {
    visible = entry.intersectionRatio >= 0.35;
    tour.classList.toggle('running', visible);
    schedule();
  },
  { threshold: 0.35 },
).observe(tour);
document.addEventListener('visibilitychange', schedule);
motion.addEventListener('change', () => {
  paused = motion.matches;
  schedule();
});

const examples = [
  {
    mode: 'Smart mode',
    focus: '₹2,50,000 next Monday',
    input: 'Pay 2.5 lakh rupees on Friday, sorry next Monday.',
    tip: 'Correct the date out loud. Check the amount before sharing.',
    edit: formatSpeech,
  },
  {
    mode: 'Developer + Vocabulary',
    focus: 'useEffect',
    input: 'Move the fetch call into use effect.',
    tip: 'Save a preferred spelling once and skip the same edit next time.',
    edit: (text: string) =>
      localEdit(text, 'developer', [
        { term: 'use effect', preferred: 'useEffect', category: 'technical', notes: '' },
      ]),
  },
  {
    mode: 'Clean mode',
    focus: 'can we meet at three?',
    input: 'Hey Priya, um, can we meet at three?',
    tip: 'Keep the natural pauses in your voice and leave the fillers out of your draft.',
    edit: (text: string) => localEdit(text, 'clean', []),
  },
];
const panel = document.querySelector<HTMLElement>('.outcomes')!;
const buttons = Array.from(panel.querySelectorAll<HTMLButtonElement>('.case-nav button'));
const result = panel.querySelector('strong')!;
let chosen = 0;
let reveal: Animation | undefined;
function change(i: number) {
  chosen = i;
  const sample = examples[i];
  buttons.forEach((b, j) => b.setAttribute('aria-pressed', String(i === j)));
  panel.querySelector('blockquote')!.textContent = sample.input;
  panel.querySelector('#case-mode')!.textContent = sample.mode;
  panel.querySelector('#case-tip')!.textContent = sample.tip;
  const text = sample.edit(sample.input);
  const index = text.indexOf(sample.focus);
  if (index < 0) result.textContent = text;
  else {
    const mark = document.createElement('mark');
    mark.textContent = sample.focus;
    result.replaceChildren(text.slice(0, index), mark, text.slice(index + sample.focus.length));
  }
  reveal?.cancel();
  if (!motion.matches) {
    reveal = result.animate(
      [
        { clipPath: 'inset(0 100% 0 0)', opacity: 0.3 },
        { clipPath: 'inset(0 0% 0 0)', opacity: 1 },
      ],
      { duration: 950, easing: 'cubic-bezier(.2,.6,.4,1)' },
    );
  }
}
buttons.forEach((b, i) => (b.onclick = () => change(i)));
panel.querySelector<HTMLButtonElement>('#case-replay')!.onclick = () => change(chosen);
const observer = new IntersectionObserver(
  ([entry]) => {
    if (entry.isIntersecting) {
      change(chosen);
      observer.disconnect();
    }
  },
  { threshold: 0.4 },
);
observer.observe(panel);

const count = document.querySelector<HTMLInputElement>('#edit-count')!;
const speed = document.querySelector<HTMLInputElement>('#edit-speed')!;
const total = document.querySelector<HTMLOutputElement>('#weekly-total')!;
const tracks = document.querySelector<HTMLElement>('.week-tracks')!;
const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].map((day) => {
  const column = document.createElement('div');
  const bar = document.createElement('i');
  column.append(bar, day);
  tracks.append(column);
  return bar;
});
function estimate() {
  const edits = count.valueAsNumber,
    seconds = speed.valueAsNumber;
  for (const input of [count, speed]) input.labels![0].querySelector('span')!.textContent = input.value;
  const time = edits * seconds * 5;
  const min = Math.floor(time / 60),
    remaining = time % 60;
  total.value =
    time === 0
      ? '0 min'
      : [min ? min + ' min' : '', remaining ? remaining + ' sec' : ''].filter(Boolean).join(' ');
  document.getElementById('week-formula')!.textContent =
    edits +
    ' ' +
    (edits === 1 ? 'edit' : 'edits') +
    ' × ' +
    seconds +
    ' ' +
    (seconds === 1 ? 'second' : 'seconds') +
    ' × 5 days';
  const scale = [300, 900, 1800, 3600, 7200, 10800, 18000].find((limit) => limit >= time)!;
  days.forEach((day, i) => {
    const cumulative = (time * (i + 1)) / 5;
    day.style.height = (cumulative / scale) * 100 + '%';
    day.dataset.value = (cumulative / 60).toLocaleString('en-US', { maximumFractionDigits: 1 }) + 'm';
  });
}
count.oninput = speed.oninput = estimate;
estimate();
const choices = [
  [
    'Tiny',
    'Start here if download size matters most. Try a short note with names and numbers. If you spend time fixing them, compare Base.',
  ],
  [
    'Base',
    'Try Base when Small feels slow on your laptop. Repeat the same sentence in both and compare the wait and the corrections.',
  ],
  [
    'Small',
    'The default for everyday messages and notes. Download it once and keep dictating offline, even when your connection drops.',
  ],
  [
    'Medium',
    'Try Medium if your PC has memory to spare. Compare a tricky phrase with Small before committing to the larger download.',
  ],
];
const options = document.querySelectorAll<HTMLButtonElement>('.priorities button');
const pick = document.querySelector<HTMLElement>('.pick-result')!;
options.forEach(
  (option, i) =>
    (option.onclick = () => {
      options.forEach((other, j) => other.setAttribute('aria-pressed', String(i === j)));
      pick.querySelector('strong')!.textContent = 'Whisper ' + choices[i][0];
      pick.querySelector('p')!.textContent = choices[i][1];
      if (!motion.matches)
        pick.animate(
          [
            { opacity: 0.4, translate: '0 9px' },
            { opacity: 1, translate: '0 0' },
          ],
          { duration: 320, easing: 'ease-out' },
        );
    }),
);

const routes = [
  ['Your voice', 'Whisper on your PC', 'Transcript'],
  ['Your voice', 'Cloud speech API', 'Transcript'],
  ['Your text', 'Local or cloud AI', 'New draft'],
];
const engines = document.querySelectorAll<HTMLButtonElement>('.engine-options button');
const route = document.querySelector<HTMLElement>('.engine-route')!;
function showEngine(index: number) {
  engines.forEach((button, i) => {
    button.setAttribute('aria-pressed', String(index === i));
    const sheet = document.getElementById(button.getAttribute('aria-controls')!)!;
    sheet.hidden = index !== i;
    if (i === index && !motion.matches)
      sheet.animate(
        [
          { opacity: 0.45, translate: '0 10px' },
          { opacity: 1, translate: '0 0' },
        ],
        { duration: 340, easing: 'ease-out' },
      );
  });
  route.querySelectorAll('span,strong').forEach((label, i) => (label.textContent = routes[index][i]));
}
engines.forEach((button, i) => (button.onclick = () => showEngine(i)));
showEngine(0);
