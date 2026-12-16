import './tour';
import './launch';
import { localEdit } from '../../packages/shared/logic';
import type { Mode } from '../../packages/shared/contracts';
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

const scenes = [
  ['“Kal 5 PM tak report bhej dena.”', 'Please send the report by 5 PM tomorrow.'],
  ['“Run my morning routine.”', 'I opened VS Code and Google. Ready when you are.'],
  ['“Note to self, buy tea.”', 'Save “Buy tea” under Shopping in your encrypted library?'],
  ['“Explain this line of code.”', 'This function returns the signed-in user’s ID.'],
];
const replies: Record<string, string[]> = {
  Byte: ['Namaste!', 'I’m listening.', 'You got this!'],
  Switch: ['Chai break?', 'Bug mila?', 'Kya scene?'],
  Dot: ['Mic on hai!', 'Haan ji?', 'Bolo, boss!'],
};
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const scene = document.querySelector<HTMLElement>('.scene')!;
const models = scene.querySelectorAll<HTMLButtonElement>('[data-model]');
const buddies = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-buddy]'));
// Each row runs clockwise from the opening speaker.
const banter = [
  [
    ['Meeting ka TL;DR?', 'Sab bole “haan ji”.', 'Main mute pe tha!'],
    ['Boss ne bola “quick call”.', 'Kitni quick?', 'Do birthdays ho gaye.'],
    ['Kal se gym pakka!', 'Kal bhi yehi bola.', 'Streak toh dekho!'],
    ['Mummy ka voice note!', 'Kitne minute ka?', 'Season one hai, bhai.'],
    ['Maine bola “comma”.', 'Aur kya likha?', '“Khaana, ma”.'],
    ['Chai kaun banayega?', 'Mera shift khatam!', 'Main bas sunta hoon.'],
  ],
  [
    ['Bug mila, yaar!', 'Kahan? Code mein?', 'Nahi, chai mein!'],
    ['Friday ko deploy?', 'Bhai, rehne de.', 'Maine suna hi nahi.'],
    ['Code chal gaya!', 'Kaise?', 'Ab haath mat lagana.'],
    ['Ek chhota sa change.', 'Kitni files?', 'Poora repo, jaanu.'],
    ['Mera crush online hai!', 'Hi bol na.', 'Merge conflict hai.'],
    ['Password kya hai?', 'Galat hai.', 'Haan, wahi toh hai!'],
  ],
  [
    ['Testing, ek do teen!', 'Chaar, paanch, chhe!', 'Maths class hai kya?'],
    ['Meri awaaz aa rahi?', 'Haan, aur cooker bhi.', 'Teen seeti. Gas band!'],
    ['Ek gaana sunau?', 'Pehle sur pakad.', 'Woh toh bhaag gaya!'],
    ['Bolo, kya likhu?', 'Bas ek minute…', 'Likh diya. Aur?'],
    ['Chup kyun ho?', 'Introvert hoon.', 'Group chat mein?!'],
    ['Kiski awaaz hai?', 'Mere keyboard ki.', 'Usko bhi chhutti do!'],
  ],
];
const turns = buddies.map(() => 0);
const note = document.querySelector<HTMLElement>('.crew-note span')!;
const tryLink = document.querySelector<HTMLAnchorElement>('.crew-note a')!;
let replyTimer = 0;
const autoplay = document.querySelector<HTMLButtonElement>('#auto-chat')!;
const lineup = document.querySelector<HTMLElement>('.lineup')!;
let inView = false;
let paused = reduced.matches;
let opener = 0;
function scheduleChat(delay: number) {
  clearTimeout(replyTimer);
  if (!paused && inView && !document.hidden) {
    replyTimer = window.setTimeout(() => chat(opener++ % buddies.length), delay);
  }
}
function resetChat() {
  clearTimeout(replyTimer);
  for (const buddy of buddies) {
    delete buddy.dataset.waiting;
    delete buddy.dataset.speaking;
    delete buddy.dataset.listen;
  }
}
function syncChat() {
  resetChat();
  autoplay.textContent = paused ? 'Play banter' : 'Pause banter';
  scheduleChat(450);
}
autoplay.onclick = () => {
  paused = !paused;
  syncChat();
};
reduced.addEventListener('change', () => {
  paused = reduced.matches;
  syncChat();
});
document.addEventListener('visibilitychange', syncChat);
new IntersectionObserver(
  ([entry]) => {
    inView = entry.intersectionRatio >= 0.45;
    syncChat();
  },
  { threshold: [0.45] },
).observe(lineup);

function chooseBuddy(name: string) {
  resetChat();
  scheduleChat(8500);
  for (const buddy of buddies) {
    const active = buddy.dataset.buddy === name;
    buddy.setAttribute('aria-pressed', String(active));
    if (active) note.textContent = name + ' · ' + buddy.querySelector('.quip')!.textContent;
  }
  tryLink.firstChild!.textContent = 'Try ' + name + ' ';
}
function chat(start: number) {
  clearTimeout(replyTimer);
  const lines = banter[start][turns[start]++ % banter[start].length];
  lines.forEach((line, offset) => {
    const buddy = buddies[(start + offset) % buddies.length];
    buddy.querySelector('.quip')!.textContent = line;
    buddy.toggleAttribute('data-waiting', offset > 0);
  });
  function speak(turn: number) {
    const speaker = (start + turn) % buddies.length;
    buddies.forEach((buddy, i) => {
      const talking = i === speaker;
      buddy.toggleAttribute('data-speaking', talking);
      buddy.toggleAttribute('data-listen', !talking);
      if (talking) {
        delete buddy.dataset.waiting;
        note.setAttribute('aria-live', paused ? 'polite' : 'off');
        note.textContent = buddy.dataset.buddy + ' · ' + lines[turn];
      } else {
        buddy.style.setProperty('--lean', i < speaker ? '4px' : '-4px');
        buddy.style.setProperty('--tilt', i < speaker ? '5deg' : '-5deg');
      }
    });
    if (turn + 1 < lines.length) replyTimer = window.setTimeout(() => speak(turn + 1), 1700);
    else
      replyTimer = window.setTimeout(() => {
        resetChat();
        scheduleChat(3200);
      }, 2100);
  }
  speak(0);
}
buddies.forEach((buddy, i) => {
  buddy.onclick = () => {
    models[i].click();
    chat(i);
  };
});
const face = scene.querySelector<SVGSVGElement>('.bot svg')!;
const eyes = face.querySelector('path')!;
const original = eyes.getAttribute('d')!;
for (const model of models)
  model.onclick = () => {
    const name = model.dataset.model!;
    chooseBuddy(name);
    scene.dataset.companion = name;
    scene.querySelector('.pet')!.setAttribute('aria-label', 'Make ' + name + ' react');
    scene.querySelector('img')!.src = name.toLowerCase() + '.webp';
    scene.querySelector('small')!.textContent = 'Tap ' + name + ' for a little surprise';
    models.forEach((x) => x.setAttribute('aria-pressed', String(x === model)));
    face.setAttribute('preserveAspectRatio', 'none');
    eyes.setAttribute(
      'd',
      name === 'Switch' ? 'M9 10v6M23 10v6' : name === 'Dot' ? 'M9 10v6M19 14l3-3 3 3' : original,
    );
  };
for (const pet of document.querySelectorAll<HTMLButtonElement>('.pet')) {
  const host = pet.closest<HTMLElement>('[data-host]');
  let greeting = 0;
  let timeout = 0;
  const react = () => {
    clearTimeout(timeout);
    pet.classList.add('excited');
    timeout = window.setTimeout(() => pet.classList.remove('excited'), 1250);
  };
  pet.onclick = () => {
    react();
    if (host) {
      const lines = replies[host.dataset.host!];
      host.querySelector('.hi')!.textContent = lines[greeting++ % lines.length];
    } else {
      const line = scene.querySelector('small')!;
      line.textContent =
        line.textContent === 'You made my day!'
          ? 'Tap ' + (scene.dataset.companion ?? 'Byte') + ' for a little surprise'
          : 'You made my day!';
    }
  };
  pet.onpointermove = (e) => {
    if (reduced.matches) return;
    const box = pet.getBoundingClientRect();
    pet.style.setProperty('--x', ((e.clientX - box.left) / box.width - 0.5) * 4 + 'px');
    pet.style.setProperty('--y', ((e.clientY - box.top) / box.height - 0.5) * 4 + 'px');
  };
  pet.onpointerleave = () => {
    pet.style.removeProperty('--x');
    pet.style.removeProperty('--y');
  };
}
const choices = document.querySelectorAll<HTMLButtonElement>('[data-scene]');
choices.forEach(
  (button, index) =>
    (button.onclick = () => {
      choices.forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
      scene.dataset.current = String(index);
      const reply = document.getElementById('reply')!;
      document.getElementById('question')!.textContent = scenes[index][0];
      reply.textContent = scenes[index][1];
      if (!reduced.matches) {
        scene
          .querySelector('.pet')!
          .animate(
            [
              { transform: 'translateY(0)' },
              { transform: 'translateY(-12px) rotate(6deg)' },
              { transform: 'translateY(0)' },
            ],
            { duration: 480 },
          );
        reply.animate(
          [
            { opacity: 0, transform: 'translateY(8px)' },
            { opacity: 1, transform: 'none' },
          ],
          { duration: 330 },
        );
      }
    }),
);

// Draw a moving bundle of fine voice lines over the static background.
const canvas = document.querySelector<HTMLCanvasElement>('.horizon canvas')!;
const ctx = canvas.getContext('2d');
if (ctx) {
  const hero = document.querySelector<HTMLElement>('.hero')!;
  let visible = false;
  let frameId = 0;
  let last = 0;
  const draw = (now: number) => {
    frameId = requestAnimationFrame(draw);
    if (now - last < 32) return;
    last = now;
    const t = now / 1000;
    const { width: w, height: h } = canvas;
    ctx.clearRect(0, 0, w, h);
    for (let i = 0; i < 20; i++) {
      const strand = i / 19;
      ctx.beginPath();
      for (let x = 0; x <= w + 6; x += 6) {
        const u = x / w;
        const swell = Math.sin(u * 12 - t * 1.4 + strand * 2.1);
        const ripple = Math.sin(u * 23 - t * 2.1 - strand * 2.6);
        const y = h * (0.65 - 0.29 * u + 0.11 * swell + 0.054 * ripple + 0.04 * Math.cos(t + u * 7));
        ctx.lineTo(x, y);
      }
      ctx.strokeStyle = i % 9 === 0 ? 'rgba(196,235,255,.52)' : 'rgba(160,193,255,.21)';
      ctx.lineWidth = i % 9 === 0 ? 1.55 : 1;
      ctx.stroke();
    }
  };
  new ResizeObserver(() => {
    canvas.width = Math.min(2400, Math.round(canvas.clientWidth * devicePixelRatio));
    canvas.height = Math.min(940, Math.round(canvas.clientHeight * devicePixelRatio));
  }).observe(canvas);
  function syncWave() {
    cancelAnimationFrame(frameId);
    const running = visible && !document.hidden && !reduced.matches;
    hero.classList.toggle('flowing', running);
    if (running) frameId = requestAnimationFrame(draw);
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    syncWave();
  }).observe(hero);
  reduced.addEventListener('change', syncWave);
  document.addEventListener('visibilitychange', syncWave);
}

// Keep content visible without JavaScript, and reveal each section only once.
const reveal = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      reveal.unobserve(entry.target);
      if (reduced.matches) continue;
      const el = entry.target;
      const index = el.matches('article,details')
        ? Array.from(el.parentElement!.children).indexOf(el) % 3
        : 0;
      el.animate(
        [
          { opacity: 0.35, translate: '0 18px' },
          { opacity: 1, translate: '0 0' },
        ],
        { duration: 560, delay: index * 70, easing: 'cubic-bezier(.2,.75,.25,1)', fill: 'backwards' },
      );
    }
  },
  { rootMargin: '0px 0px -4% 0px' },
);
document
  .querySelectorAll(
    '#demo,.wrap h2,.lineup,.story .choices,.scene,.steps article,.outcomes,.model-guide,.privacy-art,#support-root,#faq details,.end,footer',
  )
  .forEach((el) => reveal.observe(el));

const support = document.getElementById('support-root')!;
// The deferred support bundle must follow the same release as this script.
const releaseQuery =
  document.currentScript instanceof HTMLScriptElement ? new URL(document.currentScript.src).search : '';
function loadSupport() {
  const script = document.createElement('script');
  script.src = 'support.js' + releaseQuery;
  script.onerror = () => {
    support.textContent = 'Support could not load. Refresh the page to try again.';
  };
  document.head.appendChild(script);
}
// A direct support link can land before layout and fragment scrolling settle.
if (location.hash === '#support') loadSupport();
else {
  const observer = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      loadSupport();
    },
    { rootMargin: '800px 0px' },
  );
  observer.observe(support);
}
