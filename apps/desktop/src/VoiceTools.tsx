import { useEffect, useRef, useState } from 'react';
import { editDraft } from '../../../packages/shared/draftEdit';
import { Mic, Square, Undo2 } from 'lucide-react';
import type { Health, Settings } from '../../../packages/shared/contracts';
import {
  lines,
  hindiLines,
  mixedLines,
  matchRate,
  recommend,
  tune,
  type Trial,
} from '../../../packages/shared/tuning';
import { Recorder } from './audio';
const api = <T,>(action: string, data = {}) => window.gupshup.request<T>(action, data);
type Model = Settings['localModel'];
type Sample = { text: string; ms: number };
type Hardware = {
  ram: number;
  cores: number;
  battery: boolean;
  lastReleaseMs: number;
  decodeMs: number;
  inputMs: number;
};
const message = (e: unknown) => (e instanceof Error ? e.message : 'Please try again.');
function useSample(s: Settings, blocked: boolean) {
  const [phase, set] = useState('idle'),
    [error, fail] = useState(''),
    [seconds, time] = useState(0);
  const reader = useRef(new Recorder()),
    epoch = useRef(0),
    levels = useRef<number[]>([]);
  const [owner, own] = useState('');
  const active = phase === 'recording',
    busy = phase !== 'idle';
  useEffect(() => {
    const mic = reader.current;
    const stop = () => {
      epoch.current++;
      void mic.cancel();
      set('idle');
      time(0);
    };
    const hide = () => {
      if (document.hidden) stop();
    };
    if (blocked) stop();
    window.addEventListener('blur', stop);
    document.addEventListener('visibilitychange', hide);
    const off = window.gupshup.subscribe((e) => {
      if (
        (e.type === 'window.visibility' && !e.visible) ||
        (e.type === 'state' && e.snapshot.state === 'INITIALIZING') ||
        (e.type === 'assistant.lock' && e.locked)
      )
        stop();
    });
    return () => {
      off();
      window.removeEventListener('blur', stop);
      document.removeEventListener('visibilitychange', hide);
      stop();
    };
  }, [blocked]);
  async function toggle(
    models: Model[],
    language: Settings['language'],
    done: (rows: (Trial & Sample)[]) => void,
  ) {
    if (blocked || (!active && busy)) return;
    const id = ++epoch.current;
    const mic = reader.current;
    fail('');
    try {
      if (!active) {
        set('starting');
        levels.current = [];
        time(0);
        const ok = await mic.start(
          { ...s, silenceStop: 0 },
          (level, elapsed) => {
            if (epoch.current !== id) return;
            levels.current.push(level);
            time(elapsed);
            if (elapsed >= 14) {
              epoch.current++;
              void mic.cancel();
              set('idle');
              fail('Sample limit reached. Try again and stop within 14 seconds.');
            }
          },
          () => {
            if (epoch.current === id) {
              epoch.current++;
              void mic.cancel();
              set('idle');
              fail('Microphone disconnected.');
            }
          },
        );
        if (ok && id === epoch.current) set('recording');
        return;
      }
      set('measuring');
      const { audio, duration } = await mic.stop();
      if (duration < 0.4) throw Error('Read the whole sentence before stopping.');
      const sorted = levels.current.slice().sort((a, b) => a - b);
      const rows = [];
      for (const model of models) {
        if (id !== epoch.current) return;
        const sample = await api<Sample>('studio.sample', { audio, model, device: s.device, language });
        if (!sample.text.trim()) throw Error('No speech detected. Check the selected microphone.');
        rows.push({
          ...sample,
          model,
          score: 0,
          seconds: duration,
          peak: sorted.at(-1) ?? 0,
          floor: sorted[Math.floor(sorted.length / 10)] ?? 0,
        });
      }
      if (id === epoch.current) {
        done(rows);
        set('idle');
      }
    } catch (e) {
      if (id === epoch.current) {
        void mic.cancel();
        fail(message(e));
        set('idle');
      }
    }
  }
  return {
    busy,
    error,
    active,
    stop: (label: string) => {
      if (owner === label) {
        epoch.current++;
        void reader.current.cancel();
        set('idle');
      }
    },
    button: (
      models: Model[],
      language: Settings['language'],
      done: (rows: (Trial & Sample)[]) => void,
      label: string,
    ) => (
      <button
        className="button"
        disabled={blocked || !models.length || (busy && (!active || owner !== label))}
        onClick={() => {
          own(label);
          void toggle(models, language, done);
        }}
      >
        {owner === label && active ? <Square size={14} /> : <Mic size={15} />}
        {owner !== label
          ? label
          : active
            ? 'Stop · ' + seconds.toFixed(1) + ' s'
            : busy
              ? phase === 'starting'
                ? 'Starting…'
                : 'Processing locally…'
              : label}
      </button>
    ),
  };
}
type Props = { s: Settings; health: Health; change: (s: Settings) => void; blocked: boolean };
export function VoiceSetup(props: Props) {
  const [open, toggle] = useState(false);
  return (
    <details onToggle={(e) => toggle(e.currentTarget.open)}>
      <summary>Calibrate my voice (optional)</summary>
      {open && <VoiceTools {...props} onboarding />}
    </details>
  );
}
export function VoiceTools({ s, health, change, blocked, onboarding }: Props & { onboarding?: boolean }) {
  const [hw, show] = useState<Hardware>(),
    [error, fail] = useState(''),
    [locale, lang] = useState(s.studio.mixed ? 'Hinglish' : s.language === 'hi' ? 'Hindi' : 'English');
  const [trials, update] = useState<Trial[]>([]),
    [bench, compare] = useState<Trial[]>([]);
  const mic = useSample(s, blocked);
  useEffect(() => {
    const load = () =>
      void api<Hardware>('studio.hardware')
        .then(show)
        .catch((e) => fail(message(e)));
    load();
    const off = window.gupshup.subscribe((event) => {
      if (event.type === 'window.visibility' && event.visible) load();
    });
    return off;
  }, []);
  const available = (['tiny', 'base', 'small', 'medium'] as const).filter((m) =>
    health.model.available.includes(m),
  );
  const gpu = health.model.gpuCount > 0 && !health.model.gpuFailed && s.device !== 'cpu';
  const best = recommend(bench, available, gpu, hw?.ram ?? 8);
  const script = locale === 'English' ? lines : locale === 'Hindi' ? hindiLines : mixedLines;
  const language = locale === 'English' ? 'en' : locale === 'Hindi' ? 'hi' : 'auto';
  const model = available.includes(s.localModel) ? s.localModel : best;
  const result = tune(trials);
  const line = script[trials.length];
  const wpm = Math.round(
    (script.slice(0, trials.length).join(' ').split(/\s+/).length * 60) /
      Math.max(
        1,
        trials.reduce((n, t) => n + t.seconds, 0),
      ),
  );
  const [applied, setApplied] = useState(false);
  useEffect(() => {
    update([]);
    compare([]);
    setApplied(false);
  }, [s.microphone, s.device]);
  useEffect(() => {
    if (trials.length < 5) setApplied(false);
  }, [trials.length]);

  return (
    <section className="voice-tools">
      <div className="panel form-panel">
        <div className="section-heading">
          <h2>Performance</h2>
          <small>
            {hw
              ? hw.ram +
                ' GB · ' +
                hw.cores +
                ' threads · ' +
                (gpu ? 'NVIDIA' : 'CPU') +
                (hw.battery ? ' · On battery' : ' · Plugged in')
              : 'Checking hardware…'}
          </small>
        </div>
        {hw && (
          <div className="timing">
            {[
              ['Last dictation', hw.lastReleaseMs],
              ['Recognition', hw.decodeMs],
              ['Insertion', hw.inputMs],
            ].map(([name, n]) => (
              <div key={name}>
                <small>{name}</small>
                <strong>{n ? n + ' ms' : '—'}</strong>
              </div>
            ))}
          </div>
        )}
        <label className="row">
          <input
            type="checkbox"
            checked={s.studio.batterySaver}
            onChange={(e) => change({ ...s, studio: { ...s.studio, batterySaver: e.target.checked } })}
          />
          Save battery by pausing model warmup and live previews
        </label>
        {available.length ? (
          <>
            <div className="row">
              <strong>Recommended · Whisper {best[0].toUpperCase() + best.slice(1)}</strong>
              <button
                className="button"
                disabled={mic.busy}
                onClick={() =>
                  change({
                    ...s,
                    localModel: best,
                    speechProvider: 'local',
                    studio: { ...s.studio, fast: true, warm: true, idleUnload: true },
                  })
                }
              >
                Use recommended settings
              </button>
            </div>
            <details
              onToggle={(e) => {
                if (!e.currentTarget.open) mic.stop('Benchmark my voice');
              }}
            >
              <summary>Compare installed models</summary>
              <p>
                Read “{script[0]}” once, then stop. Each installed model processes the same clip locally.
                Times include model loading.
              </p>
              {mic.button(
                available,
                language,
                (rows) => compare(rows.map((t) => ({ ...t, score: matchRate(script[0], t.text) }))),
                'Benchmark my voice',
              )}
              {bench.map((t) => (
                <p key={t.model}>
                  {t.model} · {t.ms} ms · {t.score}% word match
                </p>
              ))}
            </details>
          </>
        ) : (
          <p>Download Whisper {best} in Speech to run a local benchmark and calibrate your microphone.</p>
        )}
      </div>
      {!!available.length && (
        <div className="panel form-panel">
          <div className="section-heading">
            <h2>Voice calibration</h2>
            <select
              aria-label="Calibration language"
              value={locale}
              disabled={mic.busy}
              onChange={(e) => {
                lang(e.target.value);
                update([]);
                compare([]);
              }}
            >
              {['English', 'Hindi', 'Hinglish'].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </div>
          <small>
            Whisper {model} · Five short samples. Audio stays on this device and is discarded after each
            check. This tunes settings without training a voice model.
          </small>
          <progress max={5} value={trials.length} />
          {line ? (
            <>
              <strong>
                {trials.length + 1} / 5 · {line}
              </strong>
              <div className="row">
                {mic.button(
                  [model],
                  language,
                  ([t]) => update([...trials, { ...t, score: matchRate(line, t.text) }]),
                  'Record sentence',
                )}
                {trials.length > 0 && <small>Previous match · {trials.at(-1)?.score}%</small>}
              </div>
            </>
          ) : (
            <>
              <p>
                {result.score}% word match · {wpm} prompt words/min ·{' '}
                {result.quiet ? 'Boost quiet speech' : 'Standard input'} ·{' '}
                {result.noisy ? 'Noise suppression' : 'Clean room'} ·{' '}
                {result.slow || result.score >= 80 ? 'Fast' : 'Accuracy'} mode
              </p>
              <button
                className="button primary"
                onClick={() => {
                  setApplied(true);
                  change({
                    ...s,
                    speechProvider: 'local',
                    localModel: model,
                    language,
                    noiseSuppression: result.noisy,
                    modeConfigs: {
                      ...s.modeConfigs,
                      [s.mode]: { ...s.modeConfigs[s.mode], language: 'auto' },
                    },
                    studio: {
                      ...s.studio,
                      region: '',
                      mixed: locale === 'Hinglish',
                      codeSwitch: false,
                      quiet: result.quiet,
                      fast: result.slow || result.score >= 80,
                    },
                  });
                }}
              >
                {applied ? 'Applied to draft' : 'Apply to draft'}
              </button>
            </>
          )}
          {!!trials.length && (
            <button disabled={mic.busy} onClick={() => update([])}>
              Start over
            </button>
          )}
          <small>
            {onboarding
              ? 'Continue setup to keep your changes.'
              : 'Choose Save settings above to keep changes.'}
          </small>
        </div>
      )}
      {(mic.error || error) && <p role="alert">{mic.error || error}</p>}
    </section>
  );
}
export function Revise({
  onOpen,
  s,
  text,
  apply,
  blocked,
}: {
  s: Settings;
  onOpen: (open: boolean) => void;
  text: string;
  apply: (v: string) => void;
  blocked: boolean;
}) {
  const [draft, write] = useState(''),
    [result, preview] = useState(''),
    [past, history] = useState<string[]>([]),
    [busy, wait] = useState(false),
    [error, fail] = useState('');
  const mic = useSample(s, blocked || busy);
  useEffect(() => () => onOpen(false), [onOpen]);
  const version = useRef(0);
  useEffect(() => {
    version.current++;
    preview('');
    fail('');
  }, [text]);
  async function revise() {
    wait(true);
    fail('');
    preview('');
    const id = version.current;
    try {
      const value = editDraft(text, draft) ?? (await api<string>('studio.revise', { text, request: draft }));
      if (id === version.current) preview(value);
    } catch (e) {
      fail(message(e));
    } finally {
      wait(false);
    }
  }
  return (
    <details
      className="revision"
      onToggle={(e) => {
        onOpen(e.currentTarget.open);
        if (!e.currentTarget.open) mic.stop('Speak edit');
      }}
    >
      <summary>Refine with Byte</summary>
      <p>
        Try “replace Monday with Tuesday” or “Monday ki jagah Tuesday likho” offline. Other instructions use local
        Ollama. Review changes here before copying.
      </p>
      <div className="row revise-options">
        {['Make it shorter', 'Make it more polite', 'Remove the last sentence'].map((command) => (
          <button
            key={command}
            disabled={busy || mic.busy}
            onClick={() => {
              write(command);
              preview('');
            }}
          >
            {command}
          </button>
        ))}
        {['Roman Hinglish', 'Hindi', 'English', 'Technical Hinglish'].map((style) => (
          <button
            disabled={busy || mic.busy}
            key={style}
            onClick={() => {
              write(
                'Rewrite in ' +
                  style +
                  (style === 'Hindi'
                    ? ' using Devanagari'
                    : style.includes('Hinglish')
                      ? ' in Latin script. Keep product names, API terms and code in English.'
                      : ''),
              );
              preview('');
            }}
          >
            {style}
          </button>
        ))}
      </div>
      <div className="row">
        <input
          value={draft}
          aria-label="Editing instruction"
          disabled={busy}
          maxLength={600}
          placeholder="Make it more polite and mention tomorrow"
          onChange={(e) => {
            write(e.target.value);
            preview('');
          }}
        />
        {mic.button(
          [s.localModel],
          'auto',
          ([t]) => {
            write(t.text);
            preview('');
          },
          'Speak edit',
        )}
        <button
          className="button primary"
          disabled={blocked || busy || mic.busy || !draft.trim()}
          onClick={() => void revise()}
        >
          {busy ? 'Revising…' : 'Preview edit'}
        </button>
      </div>
      {(error || mic.error) && <p role="alert">{error || mic.error}</p>}
      {result && (
        <>
          <div className="revision-pair">
            <div>
              <small>Before</small>
              <p>{text}</p>
            </div>
            <div>
              <small>After</small>
              <p>{result}</p>
            </div>
          </div>
          <button
            className="button primary"
            onClick={() => {
              history([...past.slice(-9), text]);
              apply(result);
              write('');
              preview('');
            }}
          >
            Use revision
          </button>
          <button onClick={() => preview('')}>Discard</button>
        </>
      )}
      {!!past.length && (
        <button
          disabled={busy}
          onClick={() => {
            apply(past.at(-1)!);
            history(past.slice(0, -1));
          }}
        >
          <Undo2 size={15} /> Undo edit
        </button>
      )}
    </details>
  );
}
