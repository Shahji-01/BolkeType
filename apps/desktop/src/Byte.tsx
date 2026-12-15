import { useEffect, useRef, useState } from 'react';
import './companions.css';
import {
  companions,
  type Companion,
  type State,
  type BytePreferences,
} from '../../../packages/shared/contracts';
import { byteMotion } from './byteMotion';
import './byte.css';
type Reaction = 'rest' | 'curious' | 'wink' | 'heart' | 'carried' | 'landed';

type Mood = 'idle' | 'listening' | 'thinking' | 'done' | 'retry' | 'sleeping';
const shapes = {
  led: ['111', '111', '111', '111', '111', '111', '111'],
  heart: ['0110110', '1111111', '1111111', '0111110', '0011100', '0001000'],
  wide: ['01110', '11011', '10001', '11011', '01110'],
  happy: ['0011100', '0100010', '1000001'],
  bright: ['0001000', '0011100', '0110110', '1100011'],
  smile: ['1000001', '0111110'],
  grin: ['1111111', '1000001', '0100010', '0011100'],
  open: ['0110', '1111', '1111', '1111', '1111', '0110'],
  sad: ['000011', '001100', '110000'],
  dash: ['111111'],
  round: ['0110', '1001', '1001', '0110'],
  star: ['00100', '00100', '11111', '00100', '00100'],
  question: ['01110', '10001', '00001', '00010', '00100', '00000', '00100'],
  sleep: ['11111', '00010', '00100', '01000', '11111'],
};
function Pixel({
  name,
  x,
  y,
  flip = false,
  scale = 1,
}: {
  name: keyof typeof shapes;
  x: number;
  y: number;
  flip?: boolean;
  scale?: number;
}) {
  const rows = shapes[name];
  return (
    <g
      transform={
        'translate(' +
        x +
        ' ' +
        y +
        ') scale(' +
        (flip ? -scale : scale) +
        ' ' +
        scale +
        ') translate(' +
        -rows[0].length / 2 +
        ' ' +
        -rows.length / 2 +
        ')'
      }
    >
      {rows.map((row, j) =>
        row
          .split('')
          .map((p, i) =>
            p === '1' ? <rect key={j + '-' + i} x={i} y={j} width={0.98} height={0.98} rx={0.08} /> : null,
          ),
      )}
    </g>
  );
}
export function ByteArt({
  mood,
  level = 0,
  reaction = 'rest',
  companion = 'Byte',
}: {
  mood: Mood;
  level?: number;
  reaction?: Reaction;
  companion?: Companion;
}) {
  const playful = mood === 'idle' ? reaction : 'rest';
  const eye =
    playful === 'carried'
      ? 'wide'
      : playful === 'curious' || playful === 'wink'
        ? 'open'
        : playful === 'heart'
          ? 'heart'
          : playful === 'landed'
            ? 'bright'
            : mood === 'listening'
              ? 'open'
              : mood === 'done'
                ? 'bright'
                : mood === 'sleeping' || mood === 'thinking'
                  ? 'dash'
                  : mood === 'retry'
                    ? 'sad'
                    : 'happy';
  return (
    <div data-model={companion} className={'byte-art ' + mood} data-mood={mood} data-reaction={playful}>
      <img src={'./' + companion.toLowerCase() + '.png'} alt="" draggable={false} />
      <span className="byte-glass" />
      <svg
        preserveAspectRatio={companion === 'Byte' ? 'xMidYMid meet' : 'none'}
        viewBox="0 0 32 27"
        aria-hidden="true"
      >
        <g className="byte-gaze">
          <g className="eyes" fill={playful === 'heart' ? '#ff90ad' : undefined}>
            <Pixel
              name={companion !== 'Byte' && mood === 'idle' && playful === 'rest' ? 'led' : eye}
              x={8}
              y={12}
            />
            <Pixel
              name={
                companion === 'Switch' && mood === 'idle' && playful === 'rest'
                  ? 'led'
                  : playful === 'wink'
                    ? 'happy'
                    : mood === 'thinking'
                      ? 'open'
                      : eye
              }
              x={24}
              y={12}
              flip
            />
          </g>
          {mood === 'idle' && (companion === 'Byte' || playful !== 'rest') && (
            <Pixel
              name={
                playful === 'carried'
                  ? 'round'
                  : playful === 'heart' || playful === 'landed'
                    ? 'grin'
                    : 'smile'
              }
              x={16}
              y={18}
            />
          )}
          {(playful === 'wink' || playful === 'heart' || playful === 'landed') && (
            <g fill="#ff8c91" className="byte-blush">
              <rect x="5" y="16" width="5" height="1.6" rx=".5" />
              <rect x="22" y="16" width="5" height="1.6" rx=".5" />
            </g>
          )}
        </g>
        {mood === 'done' && (
          <>
            <g className="byte-mouth">
              <Pixel name="grin" x={16} y={18} />
            </g>
            <Pixel name="star" x={26} y={6} scale={0.83} />
          </>
        )}
        {mood === 'retry' && (
          <>
            <Pixel name="happy" x={16} y={18} scale={0.75} />
            <g fill="#ffc457">
              <Pixel name="question" x={26} y={6} scale={0.82} />
            </g>
          </>
        )}
        {mood === 'sleeping' && (
          <>
            <Pixel name="round" x={16} y={17} scale={0.74} />
            <g className="snooze">
              <Pixel name="sleep" x={22} y={8.5} scale={0.54} />
              <Pixel name="sleep" x={26} y={5.5} scale={0.74} />
            </g>
          </>
        )}
        {mood === 'thinking' &&
          [0, 1, 2].map((i) => (
            <rect
              className="think-dot"
              key={i}
              x={11 + 4 * i}
              y={17}
              width={2}
              height={2}
              style={{ animationDelay: i * 0.18 + 's' }}
            />
          ))}
        {mood === 'listening' &&
          [3, 6, 9, 5, 3].map((n, i) => {
            const h = 1.7 + n * Math.sqrt(level);
            return (
              <rect
                key={i}
                className="byte-bar"
                x={9 + i * 3}
                y={19 - h / 2}
                width={1.9}
                height={h}
                rx={0.28}
                fill="#61f6ff"
              />
            );
          })}
      </svg>
      <i />
    </div>
  );
}

const badges: Partial<Record<State, string>> = {
  INITIALIZING: 'Starting',
  STOPPING: 'Finishing',
  TRANSCRIBING: 'Transcribing',
  ENHANCING: 'Refining',
  INSERTING: 'Inserting',
  RETRYING: 'Retrying',
  COMPLETED: 'Done',
  FAILED: 'Failed',
};
export function Byte() {
  const [companion, pick] = useState<Companion>('Byte');
  const [look, wear] = useState({ skin: 'Classic', accessory: 'Auto', motion: true });
  const [speaking, setSpeaking] = useState(false);
  const [badge, setBadge] = useState('');
  const [milestone, cheer] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [mood, setMood] = useState<Mood>('idle');
  const [level, setLevel] = useState(0);
  const control = useRef<HTMLButtonElement>(null);
  const motion = useRef<ReturnType<typeof byteMotion> | undefined>(undefined);
  const inside = useRef(false);
  const [reaction, reactTo] = useState<Reaction>('rest');
  const reactionTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  function cue(next: Reaction, ms = 0) {
    clearTimeout(reactionTimer.current);
    reactTo(next);
    if (ms) reactionTimer.current = setTimeout(() => reactTo(inside.current ? 'curious' : 'rest'), ms);
  }
  function greet() {
    cue('curious');
    reactionTimer.current = setTimeout(() => cue('wink', 540), 1050);
  }
  const state = useRef<State>('IDLE');
  const rest = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const gesture = useRef<
    | { x: number; y: number; phase: 'pending' | 'record' | 'drag'; timer: ReturnType<typeof setTimeout> }
    | undefined
  >(undefined);
  function idle() {
    clearTimeout(rest.current);
    setMood('idle');
    setBadge('');
    if (!inside.current && !gesture.current)
      rest.current = setTimeout(() => {
        cue('rest');
        setMood('sleeping');
      }, 45000);
  }
  function end(tapped = false) {
    const g = gesture.current;
    gesture.current = undefined;
    if (!g) return;
    clearTimeout(g.timer);
    if (g.phase === 'record') void window.gupshup.request('record.release');
    if (g.phase === 'drag') {
      motion.current?.center();
      cue('landed', 760);
    } else if (g.phase === 'pending' && tapped) cue('heart', 950);
    if (!inside.current && control.current?.querySelector('.idle')) idle();
  }
  useEffect(() => {
    const animator = byteMotion(control.current!);
    motion.current = animator;
    const release = () => end();
    const root = control.current!;
    let mouth: ReturnType<typeof setInterval> | undefined;
    let successes = 0;
    const idleMotion = setInterval(() => {
      if (
        document.hidden ||
        root.dataset.motion === 'false' ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
        gesture.current ||
        inside.current ||
        !root.querySelector('.idle')
      )
        return;
      cue(Math.random() < 0.5 ? 'wink' : 'curious', 800);
    }, 16500);
    const off = window.gupshup.subscribe((e) => {
      if (e.type === 'studio.look') wear(e);
      if (e.type === 'byte.preferences') pick(e.value.companion ?? 'Byte');
      if (e.type === 'assistant.speaking') {
        setSpeaking(e.active);
        clearInterval(mouth);
        delete root.dataset.sync;
        const frames = e.levels;
        if (e.active && frames?.length && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
          root.dataset.sync = 'true';
          const start = performance.now();
          mouth = setInterval(() => {
            const index = Math.floor((performance.now() - start) / 50);
            const level = frames[index] ?? 0;
            root.style.setProperty('--jaw', String(0.22 + 1.3 * level));
            if (index >= frames.length) clearInterval(mouth);
          }, 40);
        }
      }
      if (e.type === 'assistant.reaction') {
        setMood('idle');
        cue(e.mood, 1700);
      }
      if (e.type === 'level') {
        setLevel(e.level);
        setSeconds(Math.floor(e.duration || 0));
      }
      if (e.type !== 'byte.state') return;
      state.current = e.state;
      if (e.state === 'COMPLETED' && !e.review) successes++;
      cheer(e.state === 'COMPLETED' && !e.review && successes % 5 === 0);
      setBadge(e.state === 'COMPLETED' && e.review ? 'Review' : (badges[e.state] ?? ''));
      if (e.state === 'RECORDING') setSeconds(0);
      if (gesture.current?.phase !== 'drag') {
        cue(inside.current ? 'curious' : 'rest');
        animator.center();
      }
      clearTimeout(rest.current);
      switch (e.state) {
        case 'RECORDING':
          setMood('listening');
          break;
        case 'COMPLETED':
        case 'FAILED':
          setMood(e.state === 'FAILED' ? 'retry' : 'done');
          rest.current = setTimeout(idle, e.state === 'FAILED' ? 8000 : 2800);
          break;
        case 'IDLE':
        case 'CANCELLED':
          idle();
          break;
        default:
          setLevel(0);
          setMood('thinking');
      }
    });
    void window.gupshup.request('byte.ready');
    window.addEventListener('pointerup', release);
    return () => {
      off();
      end();
      clearInterval(mouth);
      clearInterval(idleMotion);
      animator.dispose();
      clearTimeout(reactionTimer.current);
      clearTimeout(rest.current);
      window.removeEventListener('pointerup', release);
    };
  }, []);
  return (
    <button
      ref={control}
      className="byte-control"
      data-skin={look.skin}
      data-motion={look.motion}
      data-carried={reaction === 'carried'}
      data-companion={companion}
      data-recording={mood === 'listening'}
      aria-label={companion + ', ' + mood}
      aria-description="Hold to talk · Drag to move · Double-click to open · Right-click for options"
      onPointerEnter={(e) => {
        inside.current = true;
        if (gesture.current) return;
        if (mood === 'sleeping' || mood === 'idle') {
          idle();
          greet();
          motion.current?.look(e.clientX, e.clientY);
        }
      }}
      onPointerLeave={() => {
        inside.current = false;
        if (gesture.current) return;
        motion.current?.center();
        if (reaction !== 'landed' && reaction !== 'heart') cue('rest');
        if (mood === 'idle') idle();
      }}
      onPointerDown={(e) => {
        if (!e.isPrimary || e.button !== 0 || gesture.current) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        if (mood === 'sleeping') idle();
        const timer = setTimeout(() => {
          const g = gesture.current;
          if (
            !g ||
            g.phase !== 'pending' ||
            !['IDLE', 'CANCELLED', 'FAILED', 'COMPLETED'].includes(state.current)
          )
            return;
          g.phase = 'record';
          cue('rest');
          motion.current?.center();
          void window.gupshup.request('record.press');
        }, 290);
        gesture.current = { x: e.screenX, y: e.screenY, phase: 'pending', timer };
      }}
      onPointerMove={(e) => {
        const g = gesture.current;
        if (!g) {
          if (mood === 'idle') motion.current?.look(e.clientX, e.clientY);
          return;
        }
        if (g.phase === 'record') return;
        const dx = Math.round(e.screenX - g.x),
          dy = Math.round(e.screenY - g.y);
        if ((!dx && !dy) || (g.phase === 'pending' && Math.hypot(dx, dy) < 5)) return;
        clearTimeout(g.timer);
        if (g.phase !== 'drag') cue('carried');
        motion.current?.drag(dx, dy, performance.now());
        g.phase = 'drag';
        g.x = e.screenX;
        g.y = e.screenY;
        void window.gupshup.request('byte.move', { dx, dy });
      }}
      onPointerCancel={() => end()}
      onLostPointerCapture={() => end()}
      onPointerUp={() => end(true)}
      onDoubleClick={() => {
        end();
        void window.gupshup.request('window.open');
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        end();
        void window.gupshup.request('byte.menu');
      }}
    >
      <span className="byte-shadow" />
      <span
        className="byte-sparks"
        aria-hidden="true"
        data-party={mood === 'done' || reaction === 'heart' || reaction === 'landed'}
      >
        <i>✦</i>
        <i>✧</i>
        <i>✦</i>
      </span>
      <span className="byte-rig" data-speaking={speaking}>
        {mood === 'listening' && (
          <span
            className="byte-halo"
            aria-hidden="true"
            style={{
              opacity: 0.3 + level * 0.65,
              transform: 'scale(' + (look.motion ? 0.92 + level * 0.17 : 1) + ')',
            }}
          />
        )}
        {milestone && mood === 'done' && !speaking && (
          <span className="byte-stars" aria-hidden="true">
            ✦ ✧ ✦
          </span>
        )}
        <ByteArt companion={companion} mood={speaking ? 'done' : mood} level={level} reaction={reaction} />
        <svg className="byte-wear" viewBox="0 0 100 100" aria-hidden="true">
          {mood === 'sleeping' && (
            <g className="byte-dock">
              <ellipse cx="50" cy="92" rx="29" ry="5" fill="#24325d" stroke="#93bfff" />
              <path d="M41 93h18" stroke="#69fff0" strokeWidth="2.2" strokeLinecap="round" />
            </g>
          )}
          {look.accessory === 'Glasses' && (
            <g stroke="#182845" strokeWidth="2.6" fill="#54b8ff18">
              <rect x="29" y="38" rx="5" width="19" height="13" />
              <rect x="52" y="38" rx="5" width="19" height="13" />
              <path d="M48 42h4" />
            </g>
          )}
          {(look.accessory === 'Headphones' || (look.accessory === 'Auto' && mood === 'listening')) && (
            <g stroke="#152247" strokeWidth="3" fill="#72dbff">
              <path d="M16 44C10 2 90 2 84 44" fill="none" />
              <rect x="12" y="36" width="10" height="20" rx="5" />
              <rect x="78" y="36" width="10" height="20" rx="5" />
            </g>
          )}
          {(look.accessory === 'Laptop' || (look.accessory === 'Auto' && mood === 'thinking')) && (
            <g className="byte-typing" fill="#344b83" stroke="#a1d9ff" strokeWidth="1.5">
              <rect x="33" y="65" width="34" height="20" rx="3" />
              <path d="M29 86h42M45 72l4 3-4 3m6 0h5" fill="none" />
            </g>
          )}
        </svg>
      </span>
      {mood === 'listening' && companion !== 'Byte' && !speaking ? (
        <div className="companion-meter" aria-label={'Recording ' + Math.floor(seconds) + ' seconds'}>
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6">
            <rect x="7" y="2" width="6" height="10" rx="3" />
            <path d="M4 9a6 6 0 0 0 12 0M10 15v3m-3 0h6" />
          </svg>
          {[2, 5, 10, 6, 12, 20, 10, 17, 8, 13, 6, 4, 2].map((h, i) => (
            <b key={i} style={{ height: 12 + Math.sqrt(level) * h * 4 + '%' }} />
          ))}
        </div>
      ) : (
        !speaking &&
        (badge || mood === 'listening') && (
          <span className={'byte-badge ' + mood}>
            {mood === 'listening' ? (
              <>
                ● {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
              </>
            ) : (
              badge
            )}
          </span>
        )
      )}
    </button>
  );
}

export function ByteSettings() {
  const [hover, peek] = useState<Companion>();
  const [prefs, set] = useState<BytePreferences>();
  const [error, setError] = useState('');
  useEffect(() => {
    void window.gupshup
      .request<BytePreferences>('byte.get')
      .then(set)
      .catch((e) => setError(e.message));
    return window.gupshup.subscribe((e) => {
      if (e.type === 'byte.preferences') set(e.value);
    });
  }, []);
  function save(change: Partial<BytePreferences>) {
    setError('');
    void window.gupshup.request('byte.set', { ...prefs, ...change }).catch((e) => setError(e.message));
  }
  return (
    <section className="companion-picker">
      <strong>Desktop companion</strong>
      <div role="group" aria-label="Choose a companion">
        {companions.map((name) => (
          <button
            type="button"
            aria-label={name}
            key={name}
            disabled={!prefs}
            aria-pressed={(prefs?.companion ?? 'Byte') === name}
            onMouseEnter={() => peek(name)}
            onMouseLeave={() => peek(undefined)}
            onClick={() => save({ companion: name })}
          >
            <ByteArt mood="idle" companion={name} reaction={hover === name ? 'heart' : 'rest'} />
            <span>{name}</span>
          </button>
        ))}
      </div>
      <div className="byte-settings">
        <div>
          <small>
            Your companion replaces the floating panel. Hold to talk, right-click for actions or double-click
            to review. Changes apply immediately.
          </small>
          <div className="row">
            <button disabled={!prefs} className="button" onClick={() => save({ visible: !prefs?.visible })}>
              {(prefs?.visible ? 'Hide ' : 'Show ') + (prefs?.companion ?? 'Byte')}
            </button>
            <select
              aria-label={(prefs?.companion ?? 'Byte') + ' size'}
              value={prefs?.size ?? 128}
              disabled={!prefs}
              onChange={(e) => save({ size: Number(e.target.value) })}
            >
              {[96, 128, 176].map((n) => (
                <option key={n} value={n}>
                  {n} px
                </option>
              ))}
            </select>
          </div>
          {error && <small>{error}</small>}
        </div>
      </div>
    </section>
  );
}
