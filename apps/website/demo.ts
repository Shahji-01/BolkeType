import { localEdit } from '../../packages/shared/logic';
import type { Mode } from '../../packages/shared/contracts';
const mobile = document.querySelector<HTMLButtonElement>('.menu')!;
const nav = document.querySelector('nav')!;
function menu(open: boolean) {
  mobile.setAttribute('aria-expanded', String(open));
  nav.classList.toggle('open', open);
}
mobile.onclick = () => menu(!nav.classList.contains('open'));
document.addEventListener('click', (event) => {
  if (!mobile.contains(event.target as Node)) menu(false);
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && nav.classList.contains('open')) {
    menu(false);
    mobile.focus();
  }
});
const samples: Record<Mode, string> = {
  verbatim: 'Wait, wait. Let me get this right. The last train leaves at nine fifteen.',
  clean: 'Hey Priya, um, can you send the project notes before our call at three?',
  smart: 'Let’s, um, review the draft. Next, send it to Maya by Friday.',
  developer: 'Move the fetch call into use effect and cache the result in react query.',
};
const vocabulary = [
  { term: 'use effect', preferred: 'useEffect' },
  { term: 'react query', preferred: 'React Query' },
].map((w) => ({ ...w, category: 'technical', notes: '' }));
const controls = document.querySelectorAll<HTMLButtonElement>('[data-mode]');
const raw = document.getElementById('raw')!;
const written = document.getElementById('written')!;
const timer = document.getElementById('timer')!;
const levels = document.querySelector('.levels')!;
for (let i = 0; i < 29; i++) {
  const bar = document.createElement('i');
  bar.style.height = 5 + Math.round(Math.abs(Math.sin(i * 1.35) * Math.cos(i * 0.29)) * 21) + 'px';
  bar.style.animationDelay = -i * 0.17 + 's';
  levels.appendChild(bar);
}
let selected: Mode = 'clean';
let frame = 0;
function preview(play = false) {
  cancelAnimationFrame(frame);
  const text = samples[selected];
  const output = localEdit(text, selected, vocabulary);
  raw.textContent = text;
  written.textContent = output;
  timer.textContent = '0:05';
  levels.classList.remove('playing');
  if (!play || window.matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  levels.classList.add('playing');
  const start = performance.now();
  written.setAttribute('aria-busy', 'true');
  function tick() {
    const progress = Math.min(1, (performance.now() - start) / 5000);
    timer.textContent = '0:0' + Math.floor(progress * 5);
    written.textContent = output.slice(0, Math.floor(progress * output.length));
    if (progress < 1) frame = requestAnimationFrame(tick);
    else {
      levels.classList.remove('playing');
      written.removeAttribute('aria-busy');
    }
  }
  tick();
}
for (const button of controls)
  button.onclick = () => {
    selected = button.dataset.mode as Mode;
    for (const target of controls) target.setAttribute('aria-pressed', String(target === button));
    written.removeAttribute('aria-busy');
    preview();
  };
document.getElementById('replay')!.onclick = () => preview(true);
document.getElementById('play')!.onclick = () => preview(true);
preview();
