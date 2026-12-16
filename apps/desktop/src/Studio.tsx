import { editors, toggleApp, usesDirect } from '../../../packages/shared/refinement';
import { WritingTwin } from './WritingTwin';
import { assistants, brief } from '../../../packages/shared/workspace';
import { Smartphone } from 'lucide-react';
import { calendarFile } from '../../../packages/shared/flow';
import { decryptVoice, encryptNote, decryptNote, downloadNote } from '../../../packages/shared/transfer';
import { useEffect, useState, useRef } from 'react';
import type { InitData, Settings } from '../../../packages/shared/contracts';
import {
  identifier,
  styles,
  studioSchema,
  type Style,
  type StudioSettings,
} from '../../../packages/shared/studio';
import { Recorder } from './audio';
import {
  WandSparkles,
  SlidersHorizontal,
  Workflow,
  NotebookPen,
  Library,
  ShieldCheck,
  Timer,
  Plus,
  Trash2,
} from 'lucide-react';
import './studio.css';
const tabs = [
  ['Write', WandSparkles],
  ['Personalize', SlidersHorizontal],
  ['Routines', Workflow],
  ['Meetings', NotebookPen],
  ['Library', Library],
  ['Privacy', ShieldCheck],
  ['Pocket', Smartphone],
] as const;
type Note = { id: string; title: string; text: string; date: string };
type Tab = (typeof tabs)[number][0];
function StylePicker({ value, change }: { value: Style; change: (v: Style) => void }) {
  return (
    <select aria-label="Writing style" value={value} onChange={(e) => change(e.target.value as Style)}>
      {styles.map((x) => (
        <option key={x}>{x}</option>
      ))}
    </select>
  );
}
export function Studio({
  data,
  save,
  input,
  active,
  locked,
  recording,
}: {
  data: InitData;
  save: (s: Settings) => Promise<void>;
  input: { text: string; message: string; preview?: string };
  active: boolean;
  locked: boolean;
  recording: boolean;
}) {
  const [fact, changeFact] = useState(''),
    [factIndex, pickFact] = useState<number>();
  const [pass, phrase] = useState('');
  const [images, attach] = useState<string[]>([]);
  const [agent, selectAgent] = useState<(typeof assistants)[number]>('Codex'),
    [context, setContext] = useState(''),
    [site, setSite] = useState('');
  const [ranked, rank] = useState<string[]>();
  const pocket = useRef<HTMLDivElement>(null),
    source = useRef('');
  const [incoming, receive] = useState<string | ArrayBuffer>();
  const [tab, open] = useState<Tab>('Write');
  const [archives, archive] = useState<{ id: string; date: number }[]>([]);
  const [when, schedule] = useState(''),
    [minutesLong, lengthOf] = useState(30);
  const [s, set] = useState(data.settings.studio);
  const [text, write] = useState(''),
    [out, result] = useState(''),
    [style, choose] = useState<Style>('Professional English');
  source.current = out || text;
  useEffect(() => {
    if (!active || locked || tab !== 'Pocket' || !pocket.current) {
      receive(undefined);
      return;
    }
    let disposed = false,
      release: (() => void) | undefined;
    void import('../../../packages/shared/pair')
      .then(({ pair }) => {
        if (!disposed && pocket.current) release = pair(pocket.current, () => source.current, receive);
      })
      .catch(() => {
        if (!disposed) tell('Could not load pairing. Reopen Studio.');
      });
    return () => {
      disposed = true;
      release?.();
    };
  }, [active, locked, tab]);
  const [status, tell] = useState(''),
    [busy, wait] = useState(false),
    [title, name] = useState(''),
    [search, find] = useState('');
  const [notes, list] = useState<Note[]>([]),
    [memory, remember] = useState<string[]>([]);
  const [device, hardware] = useState({
    attempted: 0,
    inserted: 0,
    fallback: 0,
    lastReleaseMs: 0,
    inputMs: 0,
    decodeMs: 0,
    preprocessedMs: 0,
    lastProcessingMs: 0,
    ram: 0,
    cores: 0,
    focusUntil: 0,
  });
  const [cue, trigger] = useState(''),
    [body, expand] = useState(''),
    [exe, app] = useState(''),
    [appStyle, setStyle] = useState<Style>('Professional English');
  const [routine, label] = useState(''),
    [steps, sequence] = useState(['Open VS Code', 'Open Google']);
  const [consent, agree] = useState(false),
    [running, record] = useState(false),
    [meeting, transcript] = useState(''),
    [speaker, setSpeaker] = useState('');
  const [vision, prompt] = useState('Extract visible text exactly. Preserve line breaks.');
  const [prior, backup] = useState<string>();
  const [inputs, setInputs] = useState<MediaDeviceInfo[]>([]);
  const [extra, second] = useState('');
  const [english, translate] = useState(false);
  const systemMic = useRef(new Recorder());
  useEffect(() => {
    if (active && tab === 'Meetings' && !locked)
      void navigator.mediaDevices
        .enumerateDevices()
        .then((devices) =>
          setInputs(
            devices.filter(
              (d) => d.kind === 'audioinput' && d.deviceId && d.deviceId !== data.settings.microphone,
            ),
          ),
        )
        .catch(error);
  }, [active, tab, locked, data.settings.microphone]);
  const mic = useRef(new Recorder()),
    chain = useRef(Promise.resolve()),
    live = useRef(false),
    pending = useRef(0),
    started = useRef(0),
    who = useRef('');
  const [jobs, count] = useState(0);
  const api = window.gupshup.request;
  const change = (v: Partial<StudioSettings>) => set({ ...s, ...v });
  const error = (e: unknown) => tell(e instanceof Error ? e.message : String(e));
  async function run(fn: () => Promise<unknown>, success = '') {
    if (busy) return;
    wait(true);
    tell('');
    try {
      await fn();
      if (success) tell(success);
    } catch (e) {
      error(e);
    } finally {
      wait(false);
    }
  }
  const edit = (v: string) => {
    write(v);
    result('');
    backup(undefined);
  };
  useEffect(() => {
    set(data.settings.studio);
  }, [data.settings.studio]);
  useEffect(() => {
    open('Write');
    edit(input.text);
    if (input.preview) result(input.preview);
    tell(input.message);
  }, [input]);
  useEffect(() => {
    if (!active || locked) return;
    if (data.settings.studio.recover && !recording)
      void api<typeof archives>('studio.recover', { action: 'list' }).then(archive).catch(error);
    else archive([]);
    void api<typeof device>('studio.hardware').then(hardware).catch(error);
    if (tab === 'Library') {
      void api<Note[]>('studio.records', { action: 'list' }).then(list).catch(error);
      void api<string[]>('studio.memory').then(remember).catch(error);
    }
  }, [tab, active, locked, recording, data.settings.studio.recover]);
  function queue(audio: ArrayBuffer, loopback = false) {
    if (audio.byteLength < 8044) return;
    const stamp = new Date(Date.now() - started.current).toISOString().slice(11, 19);
    const person = loopback ? 'Second input' : who.current.trim() || (extra ? 'Mic' : '');
    count(++pending.current);
    chain.current = chain.current.then(async () => {
      try {
        const seg = await api<{ text: string }>('studio.meeting', { audio, translate: english });
        if (seg.text.trim())
          transcript((t) => t + '[' + stamp + '] ' + (person ? person + ' · ' : '') + seg.text.trim() + '\n');
      } catch (e) {
        error(e);
        transcript((t) => t + '[' + stamp + '] [Transcription unavailable]\n');
      } finally {
        count(--pending.current);
      }
    });
  }
  async function stop() {
    if (!live.current) return;
    live.current = false;
    record(false);
    const [local, other] = await Promise.all([mic.current.stop(), systemMic.current.stop()]);
    queue(local.audio);
    queue(other.audio, true);
    agree(false);
  }
  useEffect(() => {
    if (locked || !active || recording || tab !== 'Meetings') void stop().catch(error);
    if (locked || !active) {
      phrase('');
      attach([]);
    }
  }, [locked, active, recording, tab]);
  useEffect(() => {
    const hidden = () => {
      if (document.hidden) void stop().catch(error);
    };
    document.addEventListener('visibilitychange', hidden);
    return () => document.removeEventListener('visibilitychange', hidden);
  }, []);
  useEffect(
    () => () => {
      live.current = false;
      void mic.current.cancel();
      void systemMic.current.cancel();
    },
    [],
  );
  async function start() {
    if (!consent || locked || recording || live.current || !active) return;
    started.current = Date.now();
    live.current = true;
    record(true);
    try {
      await mic.current.start(
        { ...data.settings, silenceStop: 0 },
        (_, time) => {
          if (time >= (english ? 8 : 20) && live.current) queue(mic.current.drain());
          if (pending.current >= 5 || Date.now() - started.current > 7200000) void stop().catch(error);
        },
        () => void stop().catch(error),
        true,
      );
      if (extra && live.current)
        await systemMic.current.start(
          { ...data.settings, microphone: extra, noiseSuppression: false, silenceStop: 0 },
          (_, time) => {
            if (time >= (english ? 8 : 20) && live.current) queue(systemMic.current.drain(), true);
            if (pending.current >= 5) void stop().catch(error);
          },
          () => void stop().catch(error),
        );
    } catch (e) {
      await Promise.all([mic.current.cancel(), systemMic.current.cancel()]);
      live.current = false;
      record(false);
      throw e;
    }
  }
  const transform = (kind = style, source = text) =>
    run(async () => {
      if (!source.trim()) throw Error('Add text first.');
      if (source.length > 30000) throw Error('Choose a shorter section of up to 30,000 characters.');
      const next = await api<string>('studio.transform', { text: source, style: kind });
      if (source !== text) edit(source);
      choose(kind);
      result(next);
      open('Write');
    });
  const saveNote = (source: string) =>
    run(async () => {
      list(
        await api<Note[]>('studio.records', {
          action: 'save',
          text: source,
          title: title || new Date().toLocaleString(),
        }),
      );
      name('');
    }, 'Saved to your encrypted library.');
  const saveStudio = (next = s) =>
    run(() => save({ ...data.settings, studio: studioSchema.parse(next) }), 'Studio preferences saved.');
  const copy = (source: string) => run(() => api('clipboard.copy', { text: source }), 'Copied');
  const matches = (v: string) => v.toLowerCase().includes(search.toLowerCase());
  const gpu = data.health.model.gpuCount > 0 && !data.health.model.gpuFailed;
  const recommended = (
    [
      ...(gpu
        ? ['small', 'base', 'medium', 'tiny']
        : device.ram >= 12 && device.cores >= 8
          ? ['base', 'small', 'tiny', 'medium']
          : ['tiny', 'base', 'small', 'medium']),
    ] as Settings['localModel'][]
  ).find((m) => data.health.model.available.includes(m));

  return (
    <section className="studio">
      <div className="studio-tabs">
        {tabs.map(([key, Icon]) => (
          <button
            key={key}
            aria-pressed={tab === key}
            disabled={running && tab !== key}
            onClick={() => {
              open(key);
              tell('');
            }}
          >
            <Icon size={16} />
            {key}
          </button>
        ))}
      </div>
      <div role="status" className="studio-status">
        {busy ? 'Working locally…' : status}
      </div>
      <fieldset disabled={busy || locked}>
        {tab === 'Pocket' && (
          <article>
            <h2>Pair with Byte Pocket</h2>
            <small>
              Send the current Write preview or source. Received text and audio stay here until you open them
              or leave this tab.
            </small>
            {incoming !== undefined && (
              <div className="studio-line">
                <span>{typeof incoming === 'string' ? incoming.slice(0, 100) : 'Voice clip received'}</span>
                <button
                  className="button"
                  onClick={() =>
                    void run(async () => {
                      if (text && !confirm('Replace the current Write source?')) return;
                      const v =
                        typeof incoming === 'string'
                          ? incoming
                          : (await api<{ text: string }>('studio.meeting', { audio: incoming })).text;
                      edit(v);
                      open('Write');
                    })
                  }
                >
                  {typeof incoming === 'string' ? 'Open text' : 'Transcribe locally'}
                </button>
                <button className="button" onClick={() => receive(undefined)}>
                  Discard
                </button>
              </div>
            )}
            <div className="pocket-link" ref={pocket} />
          </article>
        )}
        {tab === 'Write' && (
          <>
            <article>
              <div className="studio-heading">
                <div>
                  <h2>Magic Rewrite</h2>
                  <small>Local Ollama · review before replacing</small>
                </div>
                <StylePicker value={style} change={choose} />
              </div>
              <div className="studio-pair">
                <label>
                  Source
                  <textarea
                    value={text}
                    placeholder="Paste text, a message, code or a Hinglish idea…"
                    onChange={(e) => edit(e.target.value)}
                  />
                </label>
                <label>
                  Preview
                  <textarea
                    value={out}
                    placeholder="Your editable result appears here."
                    onChange={(e) => result(e.target.value)}
                  />
                </label>
              </div>
              <div className="row">
                <button className="button primary" onClick={() => void transform()}>
                  {out ? 'Retry' : 'Rewrite'}
                </button>
                {['camelCase', 'snake_case', 'PascalCase'].map((k) => (
                  <button className="button" key={k} onClick={() => result(identifier(text, k))}>
                    {k}
                  </button>
                ))}
                <button
                  className="button"
                  disabled={!out}
                  onClick={() => {
                    backup(text);
                    write(out);
                    result('');
                  }}
                >
                  Accept
                </button>
                <button className="button" disabled={prior === undefined} onClick={() => edit(prior ?? '')}>
                  Undo edit
                </button>
                <button className="button" onClick={() => void copy(out || text)}>
                  Copy
                </button>
                {input.message && input.text && text === input.text && (
                  <button
                    className="button"
                    disabled={!out && !prior}
                    onClick={() => void run(() => api('studio.accept', { text: out || text }))}
                  >
                    Replace original selection
                  </button>
                )}
              </div>
              <small>
                Assign Magic Rewrite in Settings → Shortcuts &amp; insertion. For unsupported editors or
                multiline text, use Copy.
              </small>
            </article>
            <article>
              <h2>Save for later</h2>
              <details>
                <summary>Byte Pocket · encrypted file transfer</summary>
                <p>
                  Open a .byte note or voice clip from Pocket for local transcription or export the current
                  preview or source. Keep your passphrase separately. There is no password recovery.
                </p>
                <input
                  type="password"
                  value={pass}
                  autoComplete="off"
                  placeholder="Passphrase · 12+ characters"
                  aria-label="Transfer passphrase"
                  onChange={(e) => phrase(e.target.value)}
                />
                <div className="studio-line">
                  <button
                    className="button"
                    onClick={() =>
                      void run(async () => {
                        downloadNote(await encryptNote(pass, out || text));
                        phrase('');
                      })
                    }
                  >
                    Encrypt &amp; save
                  </button>
                  <input
                    aria-label="Open encrypted note"
                    type="file"
                    accept=".byte"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (file)
                        void run(async () => {
                          const voice = (await file.slice(0, 4).text()) === 'GL02';
                          const next = voice
                            ? (
                                await api<{ text: string }>('studio.meeting', {
                                  audio: await decryptVoice(pass, file),
                                })
                              ).text
                            : await decryptNote(pass, file);
                          if (!next.trim()) throw Error('No speech detected.');
                          if (!text || confirm('Replace the current source?')) edit(next);
                          phrase('');
                        });
                    }}
                  />
                </div>
              </details>
              <div className="studio-line">
                <input
                  aria-label="Note title"
                  placeholder="Note title"
                  value={title}
                  onChange={(e) => name(e.target.value)}
                />
                <button className="button" onClick={() => void saveNote(out || text)}>
                  Save note
                </button>
              </div>
            </article>
            <article>
              <h2>Byte Vision</h2>
              <div
                tabIndex={0}
                className="image-pad"
                onPaste={(e) => {
                  const file = e.clipboardData.files[0];
                  if (!file || !file.type.startsWith('image/')) return;
                  e.preventDefault();
                  void run(async () => {
                    if (file.size > 15000000) throw Error('Select a smaller region.');
                    const img = await createImageBitmap(file);
                    const ratio = Math.min(1, 1400 / Math.max(img.width, img.height));
                    const frame = document.createElement('canvas');
                    frame.width = Math.max(1, Math.round(img.width * ratio));
                    frame.height = Math.max(1, Math.round(img.height * ratio));
                    frame.getContext('2d')!.drawImage(img, 0, 0, frame.width, frame.height);
                    img.close();
                    attach((old) => [...old.slice(-1), frame.toDataURL('image/jpeg', 0.85)]);
                  });
                }}
              >
                Use Win + Shift + S, then click here and paste a region. Paste a second image to compare.
                {images.map((img, i) => (
                  <img key={i} src={img} alt={'Selected region ' + (i + 1)} />
                ))}
              </div>
              {!!images.length && (
                <button className="button" onClick={() => attach([])}>
                  Clear images
                </button>
              )}
              <p>
                One display at a time, with your approval. Studio hides during a full-display capture. Hide
                sensitive windows first.
              </p>
              <div className="studio-line">
                <input
                  aria-label="Image question"
                  maxLength={300}
                  value={vision}
                  onChange={(e) => prompt(e.target.value)}
                />
                <button
                  className="button"
                  onClick={() =>
                    void run(async () => {
                      const v = await api<string>('studio.vision', { task: vision, images });
                      if (v !== 'Cancelled.') result(v);
                    })
                  }
                >
                  Review capture
                </button>
              </div>
              <div className="row">
                {[
                  'Explain the visible error',
                  'Translate visible text into ' + s.language,
                  'Explain the chart',
                  'Describe where to click next',
                  'Compare the two visible windows',
                ].map((q) => (
                  <button className="button" key={q} onClick={() => prompt(q)}>
                    {q}
                  </button>
                ))}
              </div>
            </article>
          </>
        )}
        {tab === 'Write' && (
          <article>
            <h2>Developer brief</h2>
            <small>Turn the source into a structured prompt. Review it here before copying.</small>
            <div className="studio-line">
              <select
                aria-label="Assistant target"
                value={agent}
                onChange={(e) => selectAgent(e.target.value as typeof agent)}
              >
                {assistants.map((a) => (
                  <option key={a}>{a}</option>
                ))}
              </select>
              <input
                placeholder="Project context or constraints"
                value={context}
                onChange={(e) => setContext(e.target.value)}
              />
              <button
                className="button"
                disabled={!text.trim()}
                onClick={() => result(brief(agent, text, context))}
              >
                Build preview
              </button>
            </div>
            <div className="studio-line">
              <button
                className="button"
                disabled={!(out || text).trim()}
                onClick={() => void run(() => api('studio.read', { text: (out || text).slice(0, 3000) }))}
              >
                Read aloud · first 3,000 characters
              </button>
              <button className="button" onClick={() => void run(() => api('assistant.stop'))}>
                Stop speech
              </button>
            </div>
          </article>
        )}
        {tab === 'Write' && archives.length > 0 && (
          <article>
            <h2>Interrupted recordings</h2>
            <p>
              Choose a local Whisper model under Settings. Recovery opens a transcript here for review. Delete
              the recording when finished.
            </p>
            {archives.map((a) => (
              <div className="studio-line" key={a.id}>
                <span>{new Date(a.date).toLocaleString()}</span>
                <button
                  className="button"
                  disabled={busy || recording}
                  onClick={() =>
                    void run(async () => {
                      const v = await api<string>('studio.recover', { action: 'decode', id: a.id });
                      if (!text || confirm('Replace Studio source with recovered text?')) edit(v);
                    })
                  }
                >
                  Recover locally
                </button>
                <button
                  className="button"
                  disabled={busy || recording}
                  onClick={() =>
                    void run(async () => {
                      if (confirm('Delete this recording?'))
                        archive(await api<typeof archives>('studio.recover', { action: 'delete', id: a.id }));
                    })
                  }
                >
                  Delete audio
                </button>
              </div>
            ))}
          </article>
        )}
        {tab === 'Personalize' && (
          <>
            <article>
              <div className="studio-heading">
                <h2>Speed & dictation</h2>
                <button className="button primary" onClick={() => void saveStudio()}>
                  Save changes
                </button>
              </div>
              {(
                [
                  [
                    'privateSession',
                    'Private dictation · skip history, recovery, browser rules, name hints and correction learning',
                  ],
                  [
                    'liveTyping',
                    'Type completed phrases while speaking in supported Windows text boxes. Requires automatic insertion and local Fast mode. Cancel leaves typed phrases in place.',
                  ],
                  [
                    'idleUnload',
                    'Release speech model memory after 10 minutes without speech processing. The next recording may start slower.',
                  ],
                  ['warm', 'Preload local Whisper at startup · uses memory while idle'],
                  [
                    'fast',
                    'Fast local dictation · decode phrases at pauses with a single beam. Turn off for maximum accuracy.',
                  ],
                  [
                    'codeSwitch',
                    'Detect language per phrase in fast mode · overrides fixed language and mixed mode for local speech',
                  ],
                  ['india', 'Format rupee amounts in English, Hindi and Hinglish with Indian digit grouping'],
                  ['dodge', 'Move Byte away from the typing caret during dictation'],
                  [
                    'bytePreview',
                    'Show provisional text next to Byte when live previews are on · disabled in private mode',
                  ],
                  ['extended', 'Allow 10 minutes for local-only dictation'],
                  [
                    'ghost',
                    'Place the floating bar near the typing caret when Byte is hidden. Falls back to the pointer.',
                  ],
                  ['live', 'Show recent speech while recording locally'],
                  ['confidence', 'Pause for review on uncertain local words, dates and amounts'],
                  [
                    'nearby',
                    'Use up to 400 surrounding characters for name hints in local-only dictation. Skip password fields and terminals.',
                  ],
                  ['mixed', 'Use Hindi with English technical terms for local dictation'],
                  ['nearCursor', 'Show the floating bar near the pointer when Byte is hidden'],
                  [
                    'recover',
                    'Save encrypted recovery audio for local dictation. Turning this off deletes recovery files.',
                  ],
                  ['quiet', 'Boost quiet speech with automatic microphone gain'],
                  ['learn', 'Learn spelling, capitalization and joined words from edits you copy or insert'],
                  ['invisible', 'Hide Byte and suppress floating dictation results'],
                  ['motion', 'Animate Byte'],
                ] as const
              ).map(([key, title]) => (
                <label className="check" key={key}>
                  <input
                    type="checkbox"
                    checked={s[key]}
                    onChange={(e) =>
                      change({
                        [key]: e.target.checked,
                        ...(e.target.checked && key === 'liveTyping'
                          ? { fast: true, warm: true, live: true }
                          : {}),
                        ...(e.target.checked && key === 'mixed' ? { region: '', codeSwitch: false } : {}),
                        ...(e.target.checked && key === 'codeSwitch'
                          ? { fast: true, mixed: false, region: '' }
                          : {}),
                        ...(!e.target.checked && key === 'fast'
                          ? { codeSwitch: false, liveTyping: false }
                          : {}),
                      })
                    }
                  />
                  {title}
                </label>
              ))}
              <small>
                Recovery keeps up to four interrupted recordings for 24 hours, cleaned on access or next
                launch. Successful dictation and explicit cancellation remove the active copy. Live text is
                provisional. Live typing uses verified native edit controls. Rewrites, profiles, snippets,
                review and private sessions defer insertion until Stop. Smart mode formats spoken paragraphs
                and lists. Learned corrections appear in Vocabulary. Turn Show Byte back on separately after
                invisible mode.
              </small>
              <p>
                Suggested speech model ·{' '}
                {gpu
                  ? 'Small for everyday use. Try Medium if GPU memory allows.'
                  : device.ram >= 12 && device.cores >= 8
                    ? 'Small for accuracy or Base for faster previews.'
                    : 'Base on CPU or Tiny for lower memory use.'}
              </p>
              <div className="studio-pair">
                {recommended && (
                  <button
                    className="button"
                    disabled={recording}
                    onClick={() =>
                      void run(
                        () =>
                          save({
                            ...data.settings,
                            studio: studioSchema.parse(s),
                            localModel: recommended,
                            device: 'auto',
                          }),
                        'Updated local model and enabled automatic device selection.',
                      )
                    }
                  >
                    Use installed Whisper {recommended} · auto device
                  </button>
                )}
                <label>
                  Writing preset
                  <select
                    defaultValue=""
                    onChange={(e) => {
                      const v = e.target.value;
                      if (v)
                        change(
                          v === 'work'
                            ? { style: 'Professional English', confidence: true, mixed: false }
                            : v === 'developer'
                              ? { style: 'Developer prompt', confidence: false, mixed: true }
                              : { style: 'Original', confidence: false, mixed: false },
                        );
                      e.target.value = '';
                    }}
                  >
                    <option value="">Choose a preset…</option>
                    <option value="personal">Personal · original</option>
                    <option value="work">Work · professional with review</option>
                    <option value="developer">Developer · mixed speech to prompt</option>
                  </select>
                </label>
                <label>
                  Accent
                  <select
                    value={s.accent}
                    onChange={(e) => change({ accent: e.target.value as StudioSettings['accent'] })}
                  >
                    {['Blue', 'Teal', 'Violet', 'Rose'].map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Local speech hints
                  <input
                    maxLength={1400}
                    title="Names and terms also keep this exact spelling outside Verbatim mode. Vocabulary entries take priority."
                    placeholder="Rishabh, BolKe Type, useAuth"
                    value={s.terms}
                    onChange={(e) => change({ terms: e.target.value })}
                  />
                </label>
                <label>
                  Default output
                  <StylePicker value={s.style} change={(style) => change({ style })} />
                </label>
                <label>
                  Translation language
                  <input
                    value={s.language}
                    maxLength={48}
                    onChange={(e) => change({ language: e.target.value })}
                  />
                </label>
                <label>
                  Byte color
                  <select
                    value={s.skin}
                    onChange={(e) => change({ skin: e.target.value as StudioSettings['skin'] })}
                  >
                    {['Classic', 'Mint', 'Sunset', 'Lavender'].map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Accessory
                  <select
                    value={s.accessory}
                    onChange={(e) => change({ accessory: e.target.value as StudioSettings['accessory'] })}
                  >
                    {['Auto', 'None', 'Glasses', 'Headphones', 'Laptop'].map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>
              </div>
            </article>
            <article>
              <h2>Direct typing</h2>
              <p>
                Choose apps where paste fails. Selected apps receive text as keystrokes. For Gmail and other
                web apps, select the browser. This affects every tab.
              </p>
              <div className="input-routes">
                {Object.entries(editors).map(([label, exe]) => {
                  const next = toggleApp(s.directApps, exe);
                  return (
                    <button
                      type="button"
                      key={exe}
                      disabled={next.length > 1500}
                      aria-pressed={usesDirect(s.directApps, exe)}
                      onClick={() => change({ directApps: next })}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
              <label>
                Use Unicode typing instead of clipboard paste in these apps
                <input
                  maxLength={1500}
                  placeholder="notepad.exe, Code.exe"
                  value={s.directApps}
                  onChange={(e) => change({ directApps: e.target.value })}
                />
              </label>
              <small>
                For single-line text up to 2,000 characters. Leave blank to use standard paste. Check the
                destination before retrying.
              </small>
              <button className="button" onClick={() => void saveStudio()}>
                Save typing preferences
              </button>
            </article>
            <WritingTwin settings={s} save={saveStudio} />
            <article>
              <h2>App exclusions</h2>
              <label>
                Block shortcut and manual dictation in these apps (wake listening is separate)
                <input
                  value={s.blocked}
                  placeholder="Example.exe, Other.exe"
                  maxLength={1500}
                  onChange={(e) => change({ blocked: e.target.value })}
                />
              </label>
              <button className="button" onClick={() => void saveStudio()}>
                Save exclusions
              </button>
              <h2>Browser writing rules</h2>
              <small>
                Match part of the active tab title in Chrome, Edge, Firefox, Vivaldi or Brave. First match
                overrides app style. The title stays in the local engine.
              </small>
              <div className="studio-line">
                <input
                  placeholder="Gmail"
                  value={site}
                  maxLength={90}
                  onChange={(e) => setSite(e.target.value)}
                />
                <StylePicker value={appStyle} change={setStyle} />
                <button
                  className="button"
                  disabled={site.trim().length < 2}
                  onClick={() => {
                    void saveStudio({
                      ...s,
                      sites: [
                        { site: site.trim(), style: appStyle },
                        ...s.sites.filter((x) => x.site.toLowerCase() !== site.trim().toLowerCase()),
                      ],
                    });
                    setSite('');
                  }}
                >
                  Save title rule
                </button>
              </div>
              {s.sites.map((r) => (
                <div className="studio-line" key={r.site}>
                  {r.site} · {r.style}
                  <button
                    className="button"
                    onClick={() => void saveStudio({ ...s, sites: s.sites.filter((v) => v !== r) })}
                  >
                    Remove
                  </button>
                </div>
              ))}
              <h2>App-specific writing</h2>
              <small>Use the Windows executable name. Rewrites always open for review.</small>
              <div className="studio-line">
                <input
                  placeholder="Code.exe"
                  aria-label="Executable"
                  value={exe}
                  onChange={(e) => app(e.target.value)}
                />
                <StylePicker value={appStyle} change={setStyle} />
                <button
                  className="button"
                  disabled={!exe.trim()}
                  onClick={() => {
                    void saveStudio({
                      ...s,
                      apps: [
                        { app: exe.trim(), style: appStyle },
                        ...s.apps.filter((a) => a.app.toLowerCase() !== exe.trim().toLowerCase()),
                      ],
                    });
                    app('');
                  }}
                >
                  Save rule
                </button>
              </div>
              {s.apps.map((a, i) => (
                <div key={i} className="studio-line">
                  <span>
                    {a.app} · {a.style}
                  </span>
                  <button
                    className="button"
                    onClick={() => void saveStudio({ ...s, apps: s.apps.filter((v) => v !== a) })}
                  >
                    Remove
                  </button>
                </div>
              ))}
            </article>
            <article>
              <h2>Voice snippets</h2>
              <small>{'Use {date}, {time} or {input} for words you say after the cue.'}</small>
              <details>
                <summary>Import a snippet pack from VS Code</summary>
                <small>
                  Review the cues before saving. These packs contain text only. Existing cues take priority.
                </small>
                <input
                  aria-label="Snippet pack"
                  type="file"
                  accept=".json"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (f)
                      void run(async () => {
                        if (f.size > 500000) throw Error('Pack too large.');
                        const pack = studioSchema.shape.replacements.parse(JSON.parse(await f.text()));
                        if (!pack.length) throw Error('Empty snippet pack.');
                        if (
                          confirm(
                            'Add snippets and identifier speech hints to the draft? Review them before saving.\\n' +
                              pack.map((v) => v.cue + ' → ' + v.text.slice(0, 120)).join('\\n'),
                          )
                        )
                          change({
                            terms: [
                              ...new Set([
                                ...s.terms.split(/[\n,]/),
                                ...pack
                                  .map((x) => x.text)
                                  .filter((x) => /^[\p{L}_][\p{L}\d_]{1,70}$/u.test(x)),
                              ]),
                            ]
                              .filter(Boolean)
                              .join(', ')
                              .slice(0, 1400),
                            replacements: studioSchema.shape.replacements.parse([
                              ...s.replacements,
                              ...pack.filter(
                                (p) =>
                                  !s.replacements.some((v) => v.cue.toLowerCase() === p.cue.toLowerCase()),
                              ),
                            ]),
                          });
                      });
                  }}
                />
              </details>
              <p>Speak the entire cue to expand it. Saved in local settings. Avoid private credentials.</p>
              <input
                aria-label="Snippet cue"
                placeholder="My introduction"
                value={cue}
                maxLength={100}
                onChange={(e) => trigger(e.target.value)}
              />
              <textarea
                aria-label="Expansion"
                value={body}
                maxLength={4000}
                placeholder="Full text…"
                onChange={(e) => expand(e.target.value)}
              />
              <button
                disabled={!cue.trim() || !body.trim()}
                className="button"
                onClick={() => {
                  void saveStudio({
                    ...s,
                    replacements: [
                      { cue: cue.trim(), text: body },
                      ...s.replacements.filter((a) => a.cue.toLowerCase() !== cue.trim().toLowerCase()),
                    ],
                  });
                  trigger('');
                  expand('');
                }}
              >
                Save snippet
              </button>
              {s.replacements.map((v, i) => (
                <div className="studio-line" key={i}>
                  <span>
                    {v.cue} · {v.text.slice(0, 60)}
                  </span>
                  <button
                    className="button"
                    onClick={() => {
                      trigger(v.cue);
                      expand(v.text);
                    }}
                  >
                    Edit
                  </button>
                  <button
                    className="button"
                    onClick={() =>
                      void saveStudio({ ...s, replacements: s.replacements.filter((a) => a !== v) })
                    }
                  >
                    Remove
                  </button>
                </div>
              ))}
            </article>
          </>
        )}
        {tab === 'Routines' && (
          <>
            <article>
              <h2>Voice routines</h2>
              <p>
                One supported action per step. Byte checks permissions each time. Wait between steps with
                “Wait 2 seconds” (1–30 seconds). Put message drafts last.
              </p>
              <input
                aria-label="Routine name"
                value={routine}
                maxLength={60}
                placeholder="Start development"
                onChange={(e) => label(e.target.value)}
              />
              {steps.map((step, i) => (
                <div key={i} className="studio-line">
                  <b>{i + 1}</b>
                  <input
                    aria-label={'Step ' + (i + 1)}
                    value={step}
                    maxLength={500}
                    onChange={(e) => sequence(steps.map((x, j) => (j === i ? e.target.value : x)))}
                  />
                  <button
                    className="button"
                    aria-label={'Move step ' + (i + 1) + ' up'}
                    disabled={i === 0}
                    onClick={() => {
                      const next = steps.slice();
                      next.splice(i - 1, 0, ...next.splice(i, 1));
                      sequence(next);
                    }}
                  >
                    ↑
                  </button>
                  <button
                    className="button"
                    aria-label={'Move step ' + (i + 1) + ' down'}
                    disabled={i === steps.length - 1}
                    onClick={() => {
                      const next = steps.slice();
                      next.splice(i + 1, 0, ...next.splice(i, 1));
                      sequence(next);
                    }}
                  >
                    ↓
                  </button>
                  <button
                    className="button"
                    aria-label="Remove step"
                    title="Remove step"
                    disabled={steps.length === 1}
                    onClick={() => sequence(steps.filter((_, j) => j !== i))}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
              <div className="row">
                <button
                  disabled={steps.length === 5}
                  className="button"
                  onClick={() => sequence([...steps, ''])}
                >
                  <Plus size={16} /> Add step
                </button>
                <button
                  className="button primary"
                  disabled={!routine.trim() || steps.some((x) => !x.trim())}
                  onClick={() =>
                    void saveStudio({
                      ...s,
                      routines: [
                        { name: routine.trim(), steps },
                        ...s.routines.filter((r) => r.name.toLowerCase() !== routine.trim().toLowerCase()),
                      ],
                    })
                  }
                >
                  Save routine
                </button>
              </div>
              {s.routines.map((r, i) => (
                <div className="studio-line" key={i}>
                  <span>“Run routine {r.name}”</span>
                  <button
                    className="button"
                    onClick={() => {
                      label(r.name);
                      sequence(r.steps);
                    }}
                  >
                    Edit
                  </button>
                  <button
                    className="button"
                    onClick={() =>
                      void run(
                        () => api('assistant.ask', { mode: 'actions', text: 'Run routine ' + r.name }),
                        'See Byte for the outcome.',
                      )
                    }
                  >
                    Run
                  </button>
                  <button
                    className="button"
                    onClick={() => void saveStudio({ ...s, routines: s.routines.filter((a) => a !== r) })}
                  >
                    Delete
                  </button>
                </div>
              ))}
            </article>
            <article>
              <h2>
                <Timer size={18} /> Focus timer
              </h2>
              <p>
                {device.focusUntil > Date.now()
                  ? 'Break at ' + new Date(device.focusUntil).toLocaleTimeString()
                  : 'Choose a session. Byte will remind you to take a break.'}
              </p>
              <div className="row">
                {[25, 45, 60, 0].map((minutes) => (
                  <button
                    key={minutes}
                    className="button"
                    onClick={() =>
                      void run(async () =>
                        hardware({ ...device, focusUntil: await api<number>('studio.focus', { minutes }) }),
                      )
                    }
                  >
                    {minutes ? minutes + ' min' : 'Cancel timer'}
                  </button>
                ))}
              </div>
            </article>
          </>
        )}
        {tab === 'Meetings' && (
          <article>
            <h2>Meeting notebook</h2>
            <p>
              Use the microphone alone or add a separate audio input such as Windows Stereo Mix. A loopback
              input may capture all computer sounds. Wear headphones. Sections are labeled by input. Switching
              pages or locking stops recording. Save notes before quitting. No recording file is kept.
            </p>
            <label className="check">
              <input
                type="checkbox"
                checked={consent}
                disabled={running}
                onChange={(e) => agree(e.target.checked)}
              />
              Everyone has agreed to transcription.
            </label>
            <label>
              Second input
              <select
                value={extra}
                disabled={running || !!jobs}
                onChange={(e) => {
                  second(e.target.value);
                  agree(false);
                }}
              >
                <option value="">Microphone only</option>
                {inputs.map((d, i) => (
                  <option value={d.deviceId} key={d.deviceId}>
                    {d.label || 'Input ' + (i + 1)}
                  </option>
                ))}
              </select>
            </label>
            <label className="check">
              <input
                type="checkbox"
                disabled={running || !!jobs}
                checked={english}
                onChange={(e) => translate(e.target.checked)}
              />
              Translate speech to English locally in eight-second sections
            </label>
            <div className="studio-line">
              <input
                placeholder="Optional speaker label for the next section"
                aria-label="Speaker label"
                value={speaker}
                onChange={(e) => {
                  setSpeaker(e.target.value);
                  who.current = e.target.value;
                }}
              />
              <button
                className="button primary"
                disabled={!running && (!consent || recording || !!jobs)}
                onClick={() => void run(running ? stop : start)}
              >
                {running ? 'Stop recording' : 'Start meeting'}
              </button>
            </div>
            <small>
              {running ? 'Microphone on · ' : ''}
              {jobs ? jobs + ' sections processing' : 'Ready'}
            </small>
            <textarea
              className="meeting"
              aria-label="Meeting transcript"
              disabled={running || !!jobs}
              value={meeting}
              onChange={(e) => transcript(e.target.value)}
              placeholder="Record with consent or paste a transcript here."
            />
            <input
              value={title}
              onChange={(e) => name(e.target.value)}
              placeholder="Meeting title"
              aria-label="Meeting title"
            />
            <div className="row">
              {(['Meeting notes', 'Action items', 'Subtitles', 'Follow-up email', 'Translate'] as const).map(
                (kind) => (
                  <button
                    key={kind}
                    className="button"
                    disabled={running || !!jobs}
                    onClick={() => void transform(kind, meeting)}
                  >
                    {kind}
                  </button>
                ),
              )}
              <button className="button" disabled={running || !!jobs} onClick={() => void saveNote(meeting)}>
                Save transcript
              </button>
              <button className="button" disabled={running || !!jobs} onClick={() => transcript('')}>
                Clear
              </button>
            </div>
            <details>
              <summary>Schedule a follow-up</summary>
              <div className="studio-line">
                <label>
                  Local start
                  <input type="datetime-local" value={when} onChange={(e) => schedule(e.target.value)} />
                </label>
                <label>
                  Minutes
                  <input
                    type="number"
                    min="1"
                    max="1440"
                    value={minutesLong}
                    onChange={(e) => lengthOf(Number(e.target.value))}
                  />
                </label>
                <button
                  className="button"
                  disabled={!when || !title.trim() || running}
                  onClick={() =>
                    void run(async () => {
                      const data = calendarFile(title, new Date(when), minutesLong, '', crypto.randomUUID());
                      const url = URL.createObjectURL(new Blob([data], { type: 'text/calendar' }));
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = 'follow-up.ics';
                      a.click();
                      setTimeout(() => URL.revokeObjectURL(url), 30000);
                    })
                  }
                >
                  Save calendar file
                </button>
              </div>
              <small>
                Only the title and event time are included. Import into your calendar. No invitations are
                sent.
              </small>
            </details>
          </article>
        )}
        {tab === 'Library' && (
          <>
            <article>
              <h2>Notes &amp; clipboard</h2>
              <small>
                Say “Note to self, buy coffee” to Byte. Search for Ideas, Tasks, Research, Shopping or Notes.
              </small>
              <p>
                Try “Save last dictation as Ideas”, “Read note Ideas” or “Find dictation authentication”. Byte
                asks before accessing saved text.
              </p>
              <small>
                Saved notes use Windows account encryption. Only items you save appear here. Export creates a
                readable JSON file.
              </small>
              <input
                placeholder="Find saved text or dictations…"
                aria-label="Search library"
                value={search}
                onChange={(e) => {
                  rank(undefined);
                  find(e.target.value);
                }}
              />
              <button
                className="button"
                disabled={!search.trim()}
                onClick={() =>
                  void run(async () => {
                    const r = await api<{ semantic: boolean; reason?: string; ids: string[] }>(
                      'studio.search',
                      {
                        query: search,
                      },
                    );
                    rank(r.ids);
                    tell(
                      r.semantic ? 'Closest notes by meaning and keywords.' : 'Keyword results. ' + r.reason,
                    );
                  })
                }
              >
                Find related notes
              </button>
              {ranked?.length === 0 && <p>No matching notes.</p>}
              {(ranked
                ? ranked.flatMap((id) => notes.filter((n) => n.id === id))
                : notes.filter((x) => matches(x.title + ' ' + x.text))
              ).map((n) => (
                <div className="studio-line" key={n.id}>
                  <span>
                    {n.title} · {n.text.slice(0, 80)}
                  </span>
                  <button
                    className="button"
                    onClick={() => {
                      edit(n.text);
                      open('Write');
                    }}
                  >
                    Open
                  </button>
                  <button className="button" onClick={() => void copy(n.text)}>
                    Copy
                  </button>
                  <button
                    className="button"
                    onClick={() => void run(() => api('studio.export', { text: n.text }))}
                  >
                    Export
                  </button>
                  <button
                    className="button"
                    onClick={() => {
                      if (confirm('Delete this saved note?'))
                        void run(async () =>
                          list(await api<Note[]>('studio.records', { action: 'delete', id: n.id })),
                        );
                    }}
                  >
                    Delete
                  </button>
                </div>
              ))}
              {data.history
                .filter((d) => matches(d.final))
                .slice(0, 12)
                .map((d) => (
                  <div key={d.id} className="studio-line">
                    <span>{d.final.slice(0, 90)}</span>
                    <button
                      className="button"
                      onClick={() => {
                        edit(d.final);
                        open('Write');
                      }}
                    >
                      Rewrite
                    </button>
                  </div>
                ))}
            </article>
            <article>
              <h2>Saved preferences</h2>
              <p>Enable local memory under Settings → Byte. Say “Remember that I like concise replies”.</p>
              {data.settings.byteRemember && (
                <div className="studio-line">
                  <input
                    value={fact}
                    maxLength={300}
                    aria-label="Saved preference"
                    placeholder="Project, writing style or personal preference"
                    onChange={(e) => changeFact(e.target.value)}
                  />
                  <button
                    className="button"
                    disabled={!fact.trim()}
                    onClick={() =>
                      void run(async () => {
                        remember(
                          await api<string[]>('studio.memory', {
                            remove: factIndex,
                            previous: factIndex === undefined ? undefined : memory[factIndex],
                            value: fact,
                          }),
                        );
                        changeFact('');
                        pickFact(undefined);
                      })
                    }
                  >
                    {factIndex === undefined ? 'Add preference' : 'Update preference'}
                  </button>
                </div>
              )}
              {memory.map((p, i) => (
                <div className="studio-line" key={i}>
                  <span>{p}</span>
                  <button
                    className="button"
                    onClick={() => {
                      changeFact(p);
                      pickFact(i);
                    }}
                  >
                    Edit
                  </button>
                  <button
                    className="button"
                    onClick={() =>
                      void run(async () => {
                        remember(await api<string[]>('studio.memory', { remove: i, previous: p }));
                        changeFact('');
                        pickFact(undefined);
                      })
                    }
                  >
                    Forget
                  </button>
                </div>
              ))}
              <button
                disabled={!memory.length}
                className="button"
                onClick={() => void run(() => api('studio.export', { text: memory.join('\n') }))}
              >
                Export preferences
              </button>
            </article>
          </>
        )}
        {tab === 'Privacy' && (
          <>
            <article>
              <h2>Processing &amp; storage</h2>
              {Object.entries({
                Dictation: data.settings.speechProvider,
                'Dictation editing': data.settings.enhancementProvider,
                'Studio rewriting': 'Local Ollama',
                'Meeting transcription': 'Local Whisper',
                History: data.settings.historyEnabled
                  ? 'Local plaintext · ' + (data.settings.retentionDays || 'unlimited') + ' days'
                  : 'Disabled',
                'Saved notes': 'Windows encryption',
                'Saved Byte memory': data.settings.byteRemember ? 'Windows encryption' : 'Disabled',
                'Wake microphone': data.settings.byteWake ? 'Enabled outside Studio' : 'Disabled',
                'Usage reporting': !data.settings.usageAnalytics
                  ? 'Off'
                  : data.settings.localOnly
                    ? 'Paused'
                    : 'Daily',
                'Automatic update checks': data.settings.autoUpdate ? 'GitHub' : 'Disabled',
              }).map(([k, v]) => (
                <div className="studio-line" key={k}>
                  <span>{k}</span>
                  <b>{v}</b>
                </div>
              ))}
              <p>
                Explicit web searches and opening external apps can share information. Review outgoing drafts
                and recipients.
              </p>
            </article>
            <article>
              <h2>Hardware</h2>
              <p>
                Current session · {device.inserted} of {device.attempted} automatic insertions reported
                success · {device.lastReleaseMs} ms from recording stop to completion ·{' '}
                {(device.preprocessedMs / 1000).toFixed(1)} s processed early · {device.decodeMs} ms decoding
                · {device.inputMs} ms sending input
                <br />
                {device.cores} logical processors · {device.ram} GB RAM ·{' '}
                {gpu ? 'CUDA available' : 'CPU inference'}
              </p>
              <p>
                Suggested starting model ·{' '}
                {gpu ? 'Whisper Small' : device.ram >= 8 ? 'Whisper Base' : 'Whisper Tiny'}. Compare
                recognition and speed with your own microphone.
              </p>
            </article>
          </>
        )}
      </fieldset>
    </section>
  );
}
