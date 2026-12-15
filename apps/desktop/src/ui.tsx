import './refinement.css';
import { VoiceTools, Revise, VoiceSetup } from './VoiceTools';
import { CorrectionCounts } from '../../../packages/shared/tuning';
import { microphoneIssue } from '../../../packages/shared/desktopHelp';
import { chooseModel, chooseVoice } from '../../../packages/shared/refinement';
import { PreferencesNav, extraPages } from './PreferencesNav';
import { Signal } from './Signal';
import { memo, useMemo, lazy, Suspense } from 'react';
import '../../../packages/shared/support.css';
import { Coffee } from 'lucide-react';
const Studio = lazy(async () => ({ default: (await import('./Studio')).Studio }));
import { correction } from '../../../packages/shared/studio';
import { AssistantPage, AssistantSettings } from './Assistant';
import { ShortcutField } from './ShortcutField';
import { ByteSettings } from './Byte';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Clock3, Globe2, Settings as Settings2, TextCursorInput } from 'lucide-react';
import * as Switch from '@radix-ui/react-switch';
import {
  AudioLines,
  Mic,
  Square,
  X,
  Home,
  History,
  BookOpen,
  Sparkles,
  SlidersHorizontal,
  Plug,
  ShieldCheck,
  ArrowUpRight,
  Copy,
  Trash2,
  Download,
  RefreshCw,
  Search,
  Activity,
  ChevronRight,
  Headphones,
  Sun,
  Moon,
  CircleHelp,
  Pencil,
  ClipboardPaste,
  Plus,
  Volume2,
} from 'lucide-react';
import {
  modes,
  speechProviders,
  enhancementProviders,
  providerIds,
  type Dictation,
  type ByteReply,
  type AssistantMode,
  type Health,
  type InitData,
  type Mode,
  type ProviderId,
  type Settings,
  type Snapshot,
  type Word,
} from '../../../packages/shared/contracts';
import { playCue } from './sounds';
import { ConversationInput, Recorder } from './audio';

const SupportPanel = lazy(() =>
  import('../../../packages/shared/SupportPanel').then((module) => ({ default: module.SupportPanel })),
);
const api = <T,>(action: string, data: unknown = {}) => window.gupshup.request<T>(action, data);
const titles: Record<Mode, string> = {
  verbatim: 'Verbatim',
  clean: 'Clean',
  smart: 'Smart',
  developer: 'Developer',
};
const descriptions: Record<Mode, string> = {
  verbatim: 'Your words, just as you said them.',
  clean: 'Less filler. Clearer sentences.',
  smart: 'Remove fillers and break long thoughts into paragraphs.',
  developer: 'Keep the technical details intact.',
};
const stateLabels: Record<string, string> = {
  IDLE: 'Ready when you are',
  INITIALIZING: 'Opening microphone…',
  RECORDING: 'Listening to you',
  STOPPING: 'Finishing recording…',
  TRANSCRIBING: 'Turning speech into text…',
  ENHANCING: 'Refining your words…',
  INSERTING: 'Sending to your app…',
  COMPLETED: 'Transcript',
  FAILED: 'Dictation failed',
  CANCELLED: 'Recording discarded',
  RETRYING: 'Trying again…',
};
const formatTime = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
const shortcutLabel = (shortcut: string) =>
  shortcut.replace(/CommandOrControl|Control/g, 'Ctrl').replaceAll('+', ' + ');
function recordingHelp(message: string) {
  if (/permission|notallowederror|access denied/i.test(message))
    return {
      title: 'Microphone access is blocked',
      hint: 'Open Windows Settings → Privacy & security → Microphone. Allow desktop apps to use the microphone, then record again.',
      page: 'Settings',
      section: 'General',
      action: 'Check microphone',
    };
  if (/microphone|no speech|no audible|notfounderror|overconstrained|notreadable/i.test(message))
    return {
      title: 'Check your audio input',
      hint: 'Choose a connected microphone and run the input test. If the meter stays flat, unmute the device or close other recording apps.',
      page: 'Settings',
      section: 'General',
      action: 'Check microphone',
    };
  if (/model|whisper|cuda|gpu/i.test(message))
    return {
      title: 'Check the speech model',
      hint: 'Download the selected model or choose one already on this PC. Try CPU if your GPU is unavailable.',
      page: 'Settings',
      section: 'Speech',
      action: 'Speech settings',
    };
  if (/provider|api key|quota|credential|cloud|401|429/i.test(message))
    return {
      title: 'Check your provider',
      hint: 'Check the provider and its key, or switch to Local Whisper for offline dictation.',
      page: 'Providers',
      section: 'General',
      action: 'Open providers',
    };
  return {
    title: 'Dictation could not finish',
    hint: 'Check the local engine status and try again. Copy any text you want to keep before restarting.',
    page: 'Diagnostics',
    section: 'General',
    action: 'View diagnostics',
  };
}
const inactive = (s: Snapshot) => ['IDLE', 'COMPLETED', 'CANCELLED', 'FAILED'].includes(s.state);
function Button({
  children,
  onClick,
  primary = false,
  disabled = false,
  title,
  className = '',
}: {
  children: ReactNode;
  onClick?: () => void;
  primary?: boolean;
  disabled?: boolean;
  title?: string;
  className?: string;
}) {
  return (
    <button
      title={title}
      disabled={disabled}
      onClick={onClick}
      className={`${primary ? 'button primary' : 'button'} ${className}`}
    >
      {children}
    </button>
  );
}
function Toggle({
  label,
  detail,
  checked,
  onChange,
}: {
  label: string;
  detail?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="toggle-row">
      <span>
        <strong>{label}</strong>
        {detail && <small>{detail}</small>}
      </span>
      <Switch.Root className="switch" checked={checked} onCheckedChange={onChange} aria-label={label}>
        <Switch.Thumb className="switch-thumb" />
      </Switch.Root>
    </label>
  );
}
function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}
function Brand() {
  return (
    <div className="brand">
      <img src="./mark.png" alt="" />
      BolKe Type
    </div>
  );
}
function Keys({ value }: { value: string }) {
  return (
    <span className="keys">
      {shortcutLabel(value)
        .split(' + ')
        .map((k, i) => (
          <kbd key={i}>{k}</kbd>
        ))}
    </span>
  );
}
const labels: Record<string, string> = {
  en: 'English',
  hi: 'Hindi',
  bn: 'Bengali',
  gu: 'Gujarati',
  mr: 'Marathi',
  ta: 'Tamil',
  te: 'Telugu',
  kn: 'Kannada',
  ml: 'Malayalam',
  pa: 'Punjabi',
  ur: 'Urdu',
  ne: 'Nepali',
  phrases: 'Auto per phrase',
  mixed: 'Hinglish',
  openai: 'OpenAI',
  xai: 'xAI',
  deepseek: 'DeepSeek',
  cpu: 'CPU',
  local: 'Local Whisper',
  all: 'All modes',
  auto: 'Auto-detect',
  preview: 'Preview transcript',
  copy: 'Copy to clipboard',
};
const display = (v: string) => labels[v] || v.charAt(0).toUpperCase() + v.slice(1);
function Select({
  value,
  options,
  onChange,
  label,
}: {
  value: string;
  options: readonly string[];
  onChange: (value: string) => void;
  label?: string;
}) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
      {options.map((v) => (
        <option key={v} value={v}>
          {v === 'auto' && options.includes('copy')
            ? 'Insert automatically'
            : v === 'auto' && options.includes('cpu')
              ? 'Automatic (GPU or CPU)'
              : display(v)}
        </option>
      ))}
    </select>
  );
}
function Empty({ children, icon = <AudioLines size={28} /> }: { children: ReactNode; icon?: ReactNode }) {
  return (
    <div className="empty">
      {icon}
      <p>{children}</p>
    </div>
  );
}

function HoldButton({
  assistant,
  snapshot,
  shortcut,
  onError,
}: {
  snapshot: Snapshot;
  shortcut: string;
  assistant?: AssistantMode;
  onError: (message: string) => void;
}) {
  const input = useRef<{ id: string; session: Promise<number | undefined> } | null>(null);
  const holding = snapshot.hold === 'button' && snapshot.assistant === assistant;
  const start = (id: string) => {
    if (input.current || !inactive(snapshot)) return;
    const session = assistant
      ? api<number>('assistant.press', { mode: assistant })
      : api<number | undefined>('record.press');
    input.current = { id, session };
    void session.catch((error) => {
      if (input.current?.session === session) input.current = null;
      onError(error.message);
    });
  };
  const release = useCallback(
    (id?: string) => {
      if (!input.current || (id && input.current.id !== id)) return;
      const held = input.current;
      input.current = null;
      void held.session
        .then((session) => {
          if (session) return api('record.release', { session });
        })
        .catch((error) => onError(error.message));
    },
    [onError],
  );
  useEffect(() => {
    const end = () => release();
    window.addEventListener('blur', end);
    return () => {
      window.removeEventListener('blur', end);
      end();
    };
  }, [release]);
  return (
    <button
      className="hold-button"
      aria-label={assistant ? 'Hold for Byte ' + assistant : 'Hold to talk'}
      aria-pressed={holding}
      title={
        shortcut
          ? 'Hold ' + shortcutLabel(shortcut) + ' or press and hold this button'
          : 'Press and hold to record'
      }
      disabled={!inactive(snapshot) && !holding}
      onPointerDown={(e) => {
        if (e.button !== 0 || !e.isPrimary) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        start('pointer' + e.pointerId);
      }}
      onPointerUp={(e) => release('pointer' + e.pointerId)}
      onPointerCancel={(e) => release('pointer' + e.pointerId)}
      onLostPointerCapture={(e) => release('pointer' + e.pointerId)}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          if (!e.repeat) start(e.key);
        }
      }}
      onKeyUp={(e) => release(e.key)}
      onBlur={() => {
        // Pointer capture owns a mouse hold even if focus moves inside this window.
        // Window blur, cancellation and lost capture still release the mic.
        if (!input.current?.id.startsWith('pointer')) release();
      }}
    >
      <AudioLines size={16} />
      {holding ? 'Release to finish' : 'Hold to talk'}
      {shortcut && !holding && <Keys value={shortcut} />}
    </button>
  );
}
function ShortcutMode({
  value,
  change,
}: {
  value: Settings['shortcutMode'];
  change: (v: Settings['shortcutMode']) => void;
}) {
  return (
    <Field
      label="Main shortcut behavior"
      hint={
        value === 'hold'
          ? 'Hold the keys while speaking. Release any key to transcribe. Pauses won’t stop recording.'
          : 'Press once to record and again to transcribe.'
      }
    >
      <select
        aria-label="Main shortcut behavior"
        value={value}
        onChange={(e) => change(e.target.value as Settings['shortcutMode'])}
      >
        <option value="hold">Hold to talk</option>
        <option value="toggle">Press to start and stop</option>
      </select>
    </Field>
  );
}
const HistoryView = memo(HistoryPage);
const VocabularyView = memo(VocabularyPage);
export function App() {
  const floating = window.location.hash === '#overlay';
  const [data, setData] = useState<InitData>();
  const [bootError, setBootError] = useState('');
  const [live, setLive] = useState('');
  const liveBox = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (liveBox.current) liveBox.current.scrollTop = liveBox.current.scrollHeight;
  }, [live]);
  const [studioInput, setStudioInput] = useState({ text: '', message: '' });
  const [palette, paletteOpen] = useState(false);
  const paletteBox = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!palette) return;
    const previous = document.activeElement;
    paletteBox.current?.querySelector('input')?.focus();
    return () => {
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus({ preventScroll: true });
    };
  }, [palette]);
  const [filter, filterPages] = useState('');
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (!e.repeat && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        filterPages('');
        paletteOpen((v) => !v);
      }
      if (e.key === 'Escape') paletteOpen(false);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
  const [page, setPage] = useState('Home');
  const [visitedStudio, visitStudio] = useState(false);
  useEffect(() => {
    if (page === 'Studio') visitStudio(true);
  }, [page]);
  const todayKey = new Date().toDateString();
  const today = useMemo(
    () => data?.history.filter((d) => new Date(d.created).toDateString() === todayKey) ?? [],
    [data?.history, todayKey],
  );
  const [pending, stageChanges] = useState<Partial<Settings>>({});
  const [section, setSection] = useState('General');
  const [dark, setDark] = useState(false);
  const [offline, setOffline] = useState(false);
  const workspace = useRef<HTMLDivElement>(null);
  useEffect(() => {
    workspace.current?.scrollTo(0, 0);
  }, [page, section, data?.settings.onboarded]);
  const [replies, setReplies] = useState<ByteReply[]>([]);
  const [partialReply, setPartial] = useState('');
  const [locked, setLocked] = useState(false);
  const [wakeStatus, setWakeStatus] = useState('');
  const [speaking, setSpeaking] = useState(false);
  const [notice, setNotice] = useState('');
  const counts = useRef(new CorrectionCounts());
  const [recommendation, suggest] = useState<{
    term: string;
    preferred: string;
    category: string;
    notes: string;
    count: number;
  }>();
  const [refining, setRefining] = useState(false);
  const [revised, markRevised] = useState(false);
  useEffect(() => {
    if (locked || data?.settings.studio.privateSession) {
      counts.current.clear();
      suggest(undefined);
    }
  }, [data?.settings.studio.privateSession, locked]);
  const [edited, setEdited] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [snapshot, setSnapshot] = useState<Snapshot>({
    state: 'IDLE',
    text: '',
    original: '',
    warning: '',
    error: '',
    duration: 0,
    canRetry: false,
  });
  useEffect(() => {
    if (page !== 'Providers' || floating) return;
    let stale = false;
    void api<InitData['usage']>('usage.list')
      .then((usage) => {
        if (!stale) setData((old) => (old ? { ...old, usage } : old));
      })
      .catch(() => {
        if (!stale) setOffline(true);
      });
    return () => {
      stale = true;
    };
  }, [page, floating, snapshot.state === 'COMPLETED']);
  const [duration, setDuration] = useState(0);
  const [level, setLevel] = useState(0);
  const recorder = useRef(new Recorder());
  const recordSession = useRef(0);
  const hidden = useRef(false);
  const refresh = useCallback(async () => {
    const result = await api<InitData>('init');
    setData(result);
    setSnapshot(result.snapshot);
    setOffline(false);
    setBootError('');
  }, []);
  const run = useCallback(async (work: () => Promise<unknown>, success = '') => {
    setBusy(true);
    try {
      await work();
      if (success) setNotice(success);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }, []);
  useEffect(() => {
    if (!window.gupshup) {
      setBootError(
        'Open BolKe Type with Electron using npm run dev. This page needs the secure desktop bridge.',
      );
      return;
    }
    if (!floating) void refresh().catch((e) => setBootError(e.message));
    const unsubscribe = window.gupshup.subscribe((event) => {
      if (event.type === 'window.visibility') hidden.current = !event.visible;
      if (event.type === 'live') setLive(event.text);
      if (event.type === 'studio.open') {
        setStudioInput(event);
        setPage('Studio');
      }
      if (event.type === 'state') {
        if (event.snapshot.state !== 'RECORDING') setLive('');
        if (event.snapshot.state === 'INITIALIZING') {
          setDuration(0);
          setLevel(0);
        }
        setSnapshot(event.snapshot);
        setEdited(undefined);
        markRevised(false);
        if (
          event.snapshot.state === 'INITIALIZING' ||
          event.snapshot.state === 'FAILED' ||
          event.snapshot.state === 'COMPLETED'
        ) {
          if (workspace.current?.querySelector('[data-page="Home"]')) workspace.current.scrollTo(0, 0);
          setNotice('');
        }
      }
      if (event.type === 'history.saved' && !floating) {
        const item = event.entry;
        setData((old) => {
          if (!old || !old.settings.historyEnabled || old.settings.studio.privateSession) return old;
          const days = old.settings.retentionDays;
          const cutoff = Date.now() - days * 86400000;
          return {
            ...old,
            history: [
              item,
              ...old.history.filter((d) => d.id !== item.id && (!days || Date.parse(d.created) >= cutoff)),
            ],
          };
        });
      }
      if (event.type === 'navigate' && !floating) setPage(event.page);
      if (event.type === 'level') {
        setLevel(event.level);
        setDuration(event.duration);
      }
      if (floating) return;
      if (event.type === 'palette') {
        filterPages('');
        paletteOpen(true);
      }
      if (event.type === 'assistant.conversation') setHandsFreeSession(event.session);
      if (event.type === 'assistant.lock') setLocked(event.locked);
      if (event.type === 'assistant.partial') setPartial(event.text);
      if (event.type === 'assistant.reply') {
        setPartial('');
        setReplies((prev) => [...prev, event.reply]);
      }
      if (event.type === 'assistant.speaking') setSpeaking(event.active);
      if (event.type === 'sound') void playCue(event.state);
      if (event.type === 'record:start') {
        recordSession.current = event.session;
        let chunkIndex = 0,
          offset = 0,
          lastPause = -1,
          lastChunk = 0;
        let nextPreview = 0.8,
          nextSave = 3,
          pending = false;
        setDuration(0);
        setLevel(0);
        void recorder.current
          .start(
            event.settings,
            (nextLevel, seconds) => {
              if (
                event.settings.studio.recover &&
                event.settings.speechProvider === 'local' &&
                seconds >= nextSave
              ) {
                nextSave = seconds + (seconds > 90 ? 20 : 5);
                void api('studio.checkpoint', {
                  session: event.session,
                  audio: recorder.current.preview(event.settings.studio.extended ? 600 : 180),
                }).catch(() => undefined);
              }
              const cut = recorder.current.pause;
              const st = event.settings.studio;
              if (
                st.fast &&
                event.settings.speechProvider === 'local' &&
                !pending &&
                cut >= (seconds - lastChunk >= 4 ? 0.15 : 0.24) &&
                seconds - lastChunk >= 0.85 &&
                seconds - cut > lastPause + 0.12
              ) {
                lastPause = seconds - cut;
                lastChunk = seconds;
                nextPreview = seconds + 1.2;
                pending = true;
                const { audio, next } = recorder.current.piece(chunkIndex);
                void api<boolean>('studio.phrase', { session: event.session, offset, audio })
                  .then((ok) => {
                    if (ok) {
                      chunkIndex = next;
                      offset += audio.byteLength - 44;
                    }
                  })
                  .catch(() => undefined)
                  .finally(() => {
                    pending = false;
                  });
              }
              if (
                !pending &&
                (!st.fast || (cut < 0.12 && seconds - lastChunk > 1.1)) &&
                st.live &&
                event.settings.speechProvider === 'local' &&
                seconds >= nextPreview
              ) {
                // Leave the decoder free for the final phrase instead of queuing
                // another speculative preview just after a committed pause.
                nextPreview = seconds + (st.fast ? 2 : 0.85);
                pending = true;
                void api('studio.live', {
                  seconds,
                  audio: recorder.current.preview(st.fast ? Math.min(6, seconds - offset / 32000) : 12),
                  session: event.session,
                })
                  .catch(() => undefined)
                  .finally(() => {
                    pending = false;
                  });
              }
              if (!hidden.current && !document.hidden) {
                setLevel(nextLevel);
                setDuration(seconds);
              }
              void api('record.level', { session: event.session, level: nextLevel, duration: seconds }).catch(
                () => undefined,
              );
            },
            (disconnected) => {
              void api('record.endCapture', { session: event.session, disconnected }).catch(
                () => void recorder.current.cancel(),
              );
            },
          )
          .then((started) => {
            if (started) return api('record.started', { session: event.session });
          })
          .catch((error) => {
            void api('record.error', { message: microphoneIssue(error), session: event.session });
          });
      }
      if (event.type === 'record:stop') {
        const session = recordSession.current;
        void recorder.current
          .stop()
          .then((audio) => api('dictation.process', { ...audio, session }))
          .catch((error) => {
            void api('record.error', { message: error.message, session });
          });
      }
      if (event.type === 'record:cancel') void recorder.current.cancel();
    });
    return () => {
      unsubscribe();
      if (!floating) void recorder.current.cancel();
    };
  }, [floating, refresh]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 8000);
    return () => clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    if (!data) return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      document.documentElement.dataset.theme =
        data.settings.theme === 'system' ? (media.matches ? 'dark' : 'light') : data.settings.theme;
      setDark(document.documentElement.dataset.theme === 'dark');
    };
    apply();
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [data?.settings.theme]);
  useEffect(() => {
    if (!data || floating) return;
    let polling = false,
      disposed = false;
    const timer = setInterval(
      () => {
        if (
          polling ||
          ((hidden.current || document.hidden) &&
            !offline &&
            data.health.model.download.state !== 'downloading')
        )
          return;
        polling = true;
        void api<Health>('health')
          .then((health) => {
            if (disposed) return;
            setOffline(!health.ok);
            setData((old) =>
              old && JSON.stringify(old.health) !== JSON.stringify(health) ? { ...old, health } : old,
            );
          })
          .catch(() => {
            if (!disposed) setOffline(true);
          })
          .finally(() => {
            polling = false;
          });
      },
      data.health.model.download.state === 'downloading'
        ? 900
        : offline || !data.settings.onboarded || page === 'Settings'
          ? 3000
          : 10000,
    );
    return () => {
      disposed = true;
      clearInterval(timer);
    };
  }, [Boolean(data), floating, offline, data?.health.model.download.state, data?.settings.onboarded, page]);
  const save = async (settings: Settings) => {
    const saved = await api<Settings>('settings.save', settings);
    setData((old) => (old ? { ...old, settings: saved } : old));
    if (data?.shortcutError) await refresh();
  };
  const [handsFreeSession, setHandsFreeSession] = useState(0);
  const conversation = handsFreeSession !== 0;
  const stopChat = () =>
    void api('assistant.endConversation', { session: handsFreeSession }).catch(() => setHandsFreeSession(0));
  const background = data?.settings.backgroundConversation;
  const eligible =
    (page === 'Byte' ||
      (background && page !== 'Studio' && !(page === 'Settings' && section === 'Tuning') && !refining)) &&
    !locked &&
    !floating &&
    data?.settings.localOnly &&
    !!data.settings.byteOllamaModel &&
    data.settings.speechProvider === 'local' &&
    inactive(snapshot);
  useEffect(() => {
    if (!conversation) return;
    const stop = stopChat;
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') stop();
    };
    if (!eligible) stop();
    if (!background) window.addEventListener('blur', stop);
    window.addEventListener('keydown', escape);
    const timer = setTimeout(stop, 120000); // reset after each completed turn
    return () => {
      window.removeEventListener('blur', stop);

      window.removeEventListener('keydown', escape);
      clearTimeout(timer);
    };
  }, [handsFreeSession, background, eligible, replies.length, speaking, !!partialReply]);
  const listen =
    !refining &&
    !(page === 'Settings' && section === 'Tuning') &&
    page !== 'Studio' &&
    !!data &&
    (conversation ? eligible : data.settings.byteWake) &&
    data.settings.localOnly &&
    data.settings.speechProvider === 'local' &&
    !floating &&
    (!speaking || data.settings.byteInterrupt) &&
    !locked &&
    inactive(snapshot) &&
    !partialReply;
  useEffect(() => {
    if (!listen || !data) {
      setWakeStatus('');
      return;
    }
    const reader = new Recorder();
    const settings = { ...data.settings, silenceStop: speaking ? 0.4 : conversation ? 0.78 : 1 };
    let hint = '';
    let stopped = false,
      timer: ReturnType<typeof setTimeout>;
    async function loop() {
      if (stopped) return;
      const input = conversation ? new ConversationInput() : undefined;
      let heard = false,
        ending = false;
      const end = async () => {
        if (ending || stopped) return;
        ending = true;
        try {
          const clip = await reader.stop(input?.gain);
          if (input) heard = input.heard;
          if (heard && !stopped && clip.duration > 0.4) {
            setWakeStatus(conversation ? 'Byte is thinking…' : 'Checking wake phrase…');
            const outcome = await api<unknown>('assistant.listen', {
              audio: clip.audio,
              interrupt: speaking,
              conversation,
              session: handsFreeSession,
            });
            if (outcome === 'stop') stopChat();
            if (input && !speaking && !outcome) hint = 'I missed that · Please repeat';
          }
        } catch (error) {
          if (conversation && !stopped) {
            stopChat();
            setNotice(error instanceof Error ? error.message : 'Check your local speech model.');
          }
          if (!stopped) setWakeStatus('Wake phrase unavailable. Check your local model.');
        }
        if (!stopped) timer = setTimeout(() => void loop(), conversation ? 60 : heard ? 500 : 50);
      };
      try {
        setWakeStatus(
          conversation
            ? hint || (background ? 'Hands-free · Background on' : 'Hands-free · Listening')
            : speaking
              ? 'Listening for “Hey Byte, stop”'
              : 'Listening for “Hey Byte”',
        );
        await reader.start(
          settings,
          (level, time) => {
            if (input) {
              if (input.heard && !heard) {
                heard = true;
                hint = '';
                setWakeStatus('Hearing you…');
              } else if (!heard && time > 5 && !speaking && !hint) {
                hint = 'No speech yet · Check microphone';
                setWakeStatus(hint);
              }
            } else if (level > 0.12) heard = true;
            if (time >= (speaking ? 2.8 : 11.5)) void end();
          },
          (disconnected) => {
            if (disconnected && conversation && !stopped) {
              stopChat();
              setNotice('Microphone disconnected. Choose a microphone in Settings and restart Hands-free.');
            } else void end();
          },
          true,
          input,
        );
      } catch {
        if (!stopped) {
          setWakeStatus('Microphone unavailable');
          if (conversation) {
            stopChat();
            setNotice('Check microphone permissions.');
          }
        }
      }
    }
    timer = setTimeout(() => void loop(), conversation ? 30 : 450);
    return () => {
      stopped = true;
      clearTimeout(timer);
      void reader.cancel();
    };
  }, [handsFreeSession, listen, speaking, data?.settings.microphone, data?.settings.noiseSuppression]);
  const silent = !snapshot.assistant && /no audible input|no speech detected/i.test(snapshot.error);
  const recovery = snapshot.canRetry && (
    <Button onClick={() => void run(() => api(silent ? 'record.toggle' : 'record.retry'))}>
      <RefreshCw size={14} />
      {silent ? 'Record again' : 'Retry'}
    </Button>
  );
  if (floating)
    return (
      <div className="floating" data-phase={snapshot.state}>
        <div className="floating-top">
          <AudioLines />
          <strong>{stateLabels[snapshot.state]}</strong>
          <button aria-label="Open main window" onClick={() => void api('window.open')}>
            <ArrowUpRight size={17} />
          </button>
          {inactive(snapshot) && (
            <button
              aria-label="Dismiss"
              title="Close and discard"
              onClick={() => void run(() => api('overlay.dismiss'))}
            >
              <X size={17} />
            </button>
          )}
        </div>
        {snapshot.state === 'RECORDING' ? (
          <div className="meter-row">
            <span>{formatTime(duration)}</span>
            <div className="voice-bars">
              {Array.from({ length: 23 }, (_, i) => (
                <i key={i} style={{ height: 4 + level * (10 + (i % 4) * 5) }} />
              ))}
            </div>
            <small title={live}>
              {live.slice(-32) || (snapshot.hold ? 'Release to finish' : 'Listening…')}
            </small>
          </div>
        ) : (
          <p title={snapshot.error || snapshot.warning || snapshot.text}>
            {notice ||
              (silent
                ? 'No speech detected. Check your mic and record again.'
                : snapshot.error
                  ? recordingHelp(snapshot.error).title
                  : snapshot.warning || snapshot.text || stateLabels[snapshot.state])}
          </p>
        )}
        <div className="row">
          {snapshot.state === 'RECORDING' && (
            <Button onClick={() => void run(() => api('record.toggle'))}>
              <Square size={13} />
              Stop
            </Button>
          )}
          {!inactive(snapshot) && (
            <Button onClick={() => void run(() => api('record.cancel'))}>Cancel</Button>
          )}
          {recovery}
          {snapshot.state === 'FAILED' && (
            <Button onClick={() => void run(() => api('overlay.dismiss'))}>Close</Button>
          )}
          {snapshot.text && (
            <Button onClick={() => void run(() => api('clipboard.copy', { text: snapshot.text }), 'Copied')}>
              <Copy size={13} />
              Copy
            </Button>
          )}
          {snapshot.state === 'COMPLETED' && (
            <Button
              onClick={() =>
                void run(async () =>
                  setNotice((await api<string>('text.insert', { text: snapshot.text })) || 'Paste sent'),
                )
              }
            >
              Insert
            </Button>
          )}
        </div>
      </div>
    );
  if (!data)
    return (
      <div className="boot">
        <div className="brand-mark">
          <AudioLines />
        </div>
        <h1>BolKe Type</h1>
        <p>{bootError || 'Starting your private writing space…'}</p>
        {bootError && (
          <Button
            onClick={() =>
              void run(async () => {
                await api('service.restart');
                await refresh();
              })
            }
          >
            <RefreshCw size={16} />
            Restart local engine
          </Button>
        )}
      </div>
    );
  const s = data.settings;
  const holdKey =
    s.shortcutMode === 'hold' && !data.shortcutError?.includes(s.shortcut) ? s.shortcut : s.pushShortcut;
  const navigation = [
    { label: 'Home', icon: Home },
    { label: 'Byte', icon: AudioLines },
    { label: 'Studio', icon: Sparkles },
    { label: 'History', icon: History },
    { label: 'Vocabulary', icon: BookOpen },
    { label: 'AI Modes', icon: SlidersHorizontal },
    { label: 'Providers', icon: Plug },
    { label: 'Settings', icon: Settings2 },
    { label: 'Diagnostics', icon: Activity },
    { label: 'Support & feedback', icon: Coffee },
  ];
  const preferencesOpen = page === 'Settings' || extraPages.includes(page);
  const missing = s.speechProvider === 'local' && !data.health.model.available.includes(s.localModel);
  const download = data.health.model.download;
  const loading = download.state === 'downloading';
  const recording = snapshot.state === 'RECORDING';
  const engine =
    s.speechProvider === 'local' ? 'Whisper ' + display(s.localModel) : display(s.speechProvider);
  const modeLanguage = s.modeConfigs[s.mode].language;
  const language = modeLanguage === 'auto' ? s.language : modeLanguage;
  const go = (next: string, section = 'General') => {
    setSection(section);
    setPage(next);
  };
  const candidate =
    !revised && edited && !s.studio.privateSession ? correction(snapshot.text, edited) : undefined;
  const suggestion =
    candidate && !data.vocabulary.some((w) => w.term.toLowerCase() === candidate.term.toLowerCase())
      ? candidate
      : undefined;
  const saveSpelling = async () => {
    if (!suggestion) return;
    await api('vocabulary.save', suggestion);
    const vocabulary = await api<Word[]>('vocabulary.list');
    setData((old) => (old ? { ...old, vocabulary } : old));
  };
  const learnCorrection = async () => {
    if (s.studio.learn) await saveSpelling();
    else if (suggestion && !locked) {
      const count = counts.current.add(suggestion.term, suggestion.preferred, recordSession.current);
      if (count >= 3) suggest({ ...suggestion, count });
    }
  };
  const toggleRecord = () => void run(() => api('record.toggle'));
  const toast = (notice || busy) && (
    <div className="toast" role="status">
      {busy && <RefreshCw size={15} className="spin" />}
      {notice || 'Working…'}
      <button aria-label="Dismiss notification" onClick={() => setNotice('')}>
        <X size={15} />
      </button>
    </div>
  );
  const help = recordingHelp(snapshot.error);
  const result = (snapshot.error || snapshot.warning || snapshot.text || !inactive(snapshot)) && (
    <section className="result panel" aria-live="polite">
      <div className="section-heading">
        <h2>
          {snapshot.assistant && snapshot.state === 'ENHANCING'
            ? 'Byte is thinking…'
            : stateLabels[snapshot.state]}
        </h2>
        {snapshot.state === 'RECORDING' && (
          <span className="capture-meter" aria-live="off">
            <span aria-hidden="true">
              {Array.from({ length: 13 }, (_, i) => (
                <i
                  key={i}
                  style={{ transform: 'scaleY(' + (0.16 + level * (0.45 + 0.39 * Math.sin(i * 2.1))) + ')' }}
                />
              ))}
            </span>
            {formatTime(duration)}
            <small>{level > 0.01 ? 'Hearing you' : 'Listening'}</small>
          </span>
        )}
        <div className="row">
          {recording && (page !== 'Home' || !s.onboarded) && (
            <Button primary onClick={toggleRecord}>
              {snapshot.assistant ? 'Finish speaking' : 'Finish dictation'}
            </Button>
          )}
          {!inactive(snapshot) && (
            <Button onClick={() => void run(() => api('record.cancel'))}>
              <X size={14} />
              Cancel
            </Button>
          )}
          {recovery}
          {inactive(snapshot) && (
            <button
              title="Dismiss result and discard retry audio"
              onClick={() => void run(() => api('record.discard'))}
            >
              <X size={18} />
            </button>
          )}
        </div>
      </div>
      {snapshot.error && (
        <div className="record-help" role="alert">
          <div>
            <strong>{help.title}</strong>
            <p>{help.hint}</p>
            <details>
              <summary>Technical details</summary>
              <p>{snapshot.error}</p>
            </details>
          </div>
          {s.onboarded && <Button onClick={() => go(help.page, help.section)}>{help.action}</Button>}
        </div>
      )}
      {recording && live && (
        <p ref={liveBox} className="live-preview">
          <small>Live · provisional</small> {live}
        </p>
      )}
      {snapshot.warning && <p className="warning">{snapshot.warning}</p>}
      {inactive(snapshot) && snapshot.text && (
        <>
          {!!snapshot.review?.length && (
            <div className="check-terms" aria-label="Check before inserting">
              {snapshot.review.map((term, i) => (
                <mark key={i}>{term}</mark>
              ))}
            </div>
          )}
          <textarea
            className="transcript"
            aria-label="Current transcript"
            value={edited ?? snapshot.text}
            onChange={(e) => setEdited(e.target.value)}
          />
          <div className="row">
            <Button
              onClick={() => {
                setStudioInput({ text: edited ?? snapshot.text, message: '' });
                go('Studio');
              }}
            >
              Rewrite
            </Button>
            <Button
              onClick={() =>
                void run(async () => {
                  await api('clipboard.copy', { text: edited ?? snapshot.text });
                  await learnCorrection();
                }, 'Copied to clipboard')
              }
            >
              <Copy size={15} />
              Copy text
            </Button>
            <Button
              onClick={() =>
                void run(async () => {
                  const message = await api<string>('text.insert', { text: edited ?? snapshot.text });
                  if (!message) await learnCorrection();
                  setNotice(message || 'Paste sent to the captured application.');
                })
              }
            >
              <ClipboardPaste size={15} />
              Insert into captured app
            </Button>
          </div>
          {s.onboarded && !locked && (
            <Revise
              onOpen={setRefining}
              key={recordSession.current}
              s={s}
              text={edited ?? snapshot.text}
              blocked={!!(busy || conversation || listen)}
              apply={(value) => {
                markRevised(true);
                setEdited(value);
              }}
            />
          )}
          {suggestion && !s.studio.learn && !recommendation && (
            <div className="finish-strip">
              <span>
                Use “{suggestion.preferred}” for “{suggestion.term}” next time?
              </span>
              <Button disabled={busy} onClick={() => void run(saveSpelling, 'Spelling saved in Vocabulary')}>
                Remember spelling
              </Button>
            </div>
          )}
          {edited !== undefined && (
            <small>
              {s.studio.learn && suggestion
                ? 'New spelling changes will be learned locally on Copy or Insert. '
                : ''}
              Preview edits apply to Copy and Insert here. History and the paste shortcut keep the saved
              result.
            </small>
          )}
          {snapshot.original !== (edited ?? snapshot.text) && (
            <details>
              <summary>Original transcript</summary>
              <p>{snapshot.original}</p>
            </details>
          )}
        </>
      )}
    </section>
  );
  if (!s.onboarded)
    return (
      <div className="setup-shell">
        <Onboarding
          settings={s}
          health={data.health}
          updateHealth={(health) => setData((old) => (old ? { ...old, health } : old))}
          save={save}
          run={run}
          snapshot={snapshot}
          result={
            <>
              {data.shortcutError && (
                <p className="warning">
                  {shortcutLabel(data.shortcutError)}. Use the recorder button or change shortcuts in Settings
                  after setup.
                </p>
              )}
              {result}
            </>
          }
        />
        {toast}
      </div>
    );
  return (
    <div className="app-shell" data-accent={s.studio.accent}>
      {palette && (
        <div className="palette-cover" onClick={() => paletteOpen(false)}>
          <section
            className="panel palette"
            ref={paletteBox}
            aria-modal="true"
            onKeyDown={(e) => {
              if (!['ArrowDown', 'ArrowUp', 'Tab'].includes(e.key) || e.altKey || e.ctrlKey) return;
              const items = Array.from(
                e.currentTarget.querySelectorAll<HTMLElement>('input,button:not(:disabled)'),
              );
              const index = items.indexOf(document.activeElement as HTMLElement);
              const delta = e.key === 'ArrowUp' || (e.key === 'Tab' && e.shiftKey) ? -1 : 1;
              e.preventDefault();
              items[(index + delta + items.length) % items.length]?.focus();
            }}
            role="dialog"
            aria-label="Go to"
            onClick={(e) => e.stopPropagation()}
          >
            <input
              aria-label="Find a page"
              placeholder="Find a page or ask Byte…"
              value={filter}
              onChange={(e) => filterPages(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  const match = navigation.find((n) => n.label.toLowerCase().includes(filter.toLowerCase()));
                  if (match) {
                    go(match.label);
                    paletteOpen(false);
                  }
                }
              }}
            />
            {filter.trim() &&
              (['chat', 'actions'] as const).map((mode) => (
                <button
                  key={mode}
                  className="nav-item"
                  onClick={() => {
                    paletteOpen(false);
                    go('Byte');
                    void run(() => api('assistant.ask', { mode, text: filter.trim() }));
                    filterPages('');
                  }}
                >
                  {mode === 'chat' ? 'Ask Byte' : 'Run command'}
                </button>
              ))}
            {(['chat', 'actions'] as const).map((mode) => (
              <HoldButton
                key={mode}
                assistant={mode}
                snapshot={snapshot}
                shortcut={mode === 'chat' ? s.chatShortcut : s.actionShortcut}
                onError={setNotice}
              />
            ))}
            {navigation
              .filter((n) => n.label.toLowerCase().includes(filter.toLowerCase()))
              .map((n) => (
                <button
                  className="nav-item"
                  key={n.label}
                  onClick={() => {
                    go(n.label);
                    paletteOpen(false);
                  }}
                >
                  <n.icon size={16} />
                  {n.label}
                </button>
              ))}
          </section>
        </div>
      )}
      <aside className="sidebar" inert={palette}>
        <Brand />
        <button
          className="nav-item"
          onClick={() => {
            filterPages('');
            paletteOpen(true);
          }}
        >
          <Search size={16} />
          Go to… <kbd>Ctrl K</kbd>
        </button>
        <nav aria-label="Main navigation">
          {navigation.map(({ label, icon: Icon }, index) => (
            <div key={label}>
              {index === 0 && <div className="nav-caption">Workspace</div>}
              {index === 5 && <div className="nav-caption">Preferences</div>}
              <button
                className={page === label ? 'nav-item selected' : 'nav-item'}
                aria-current={page === label ? 'page' : undefined}
                onClick={() => go(label)}
              >
                <Icon size={17.5} />
                {label}
                {label === 'Settings' && Object.keys(pending).length > 0 && (
                  <span className="count" aria-hidden="true" title="Unsaved changes">
                    ●
                  </span>
                )}
                {label === 'History' && data.history.length > 0 && (
                  <span className="count" aria-hidden="true">
                    {data.history.length}
                  </span>
                )}
              </button>
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <button className="privacy-note" onClick={() => go('Settings', 'Privacy')}>
            <ShieldCheck size={19} />
            <span>
              {s.localOnly ? 'Local-only mode' : 'Cloud enabled'}
              <small>{s.localOnly ? 'Cloud access blocked' : 'Review permissions'}</small>
            </span>
            <ChevronRight size={14} />
          </button>
          <div className="utilities">
            <button onClick={() => void run(() => save({ ...s, onboarded: false }))}>
              <CircleHelp size={16} />
              Setup guide
            </button>
            <button
              title={dark ? 'Use light theme' : 'Use dark theme'}
              onClick={() => void run(() => save({ ...s, theme: dark ? 'light' : 'dark' }))}
            >
              {dark ? <Sun size={17} /> : <Moon size={17} />}
            </button>
          </div>
        </div>
      </aside>
      <div className="workspace" ref={workspace} inert={palette}>
        <main className="content" data-page={page}>
          <header className="page-title">
            <h1>{page === 'Home' ? 'Dictation' : page}</h1>
            {wakeStatus && <small role="status">{wakeStatus}</small>}
            <button className="engine" onClick={() => go(missing ? 'Settings' : 'Diagnostics', 'Speech')}>
              <span className={missing || offline ? 'dot pending' : 'dot'} />
              {offline
                ? 'Engine unavailable'
                : missing
                  ? loading
                    ? 'Downloading model'
                    : 'Model needed'
                  : data.health.model.loading
                    ? 'Loading model…'
                    : engine +
                      (s.speechProvider === 'local' && data.health.model.loaded === s.localModel
                        ? ' · ' + data.health.model.device.toUpperCase()
                        : '')}
              <ChevronRight size={13} />
            </button>
          </header>
          {preferencesOpen && <PreferencesNav page={page} section={section} go={go} />}
          {offline && (
            <div className="finish-strip" role="alert">
              <div>
                <strong>Local engine disconnected</strong>
                <p>Checking the connection automatically. Your current text stays available.</p>
              </div>
              <Button
                disabled={busy || !inactive(snapshot)}
                onClick={() =>
                  void run(async () => {
                    await api('service.restart');
                    await refresh();
                  }, 'Local engine reconnected')
                }
              >
                Reconnect
              </Button>
            </div>
          )}
          {data.shortcutError && (
            <div className="warning row" role="alert">
              <span>{shortcutLabel(data.shortcutError)}. Use the recorder button.</span>
              <button onClick={() => go('Settings', 'Shortcuts')}>
                Edit shortcuts <ChevronRight size={14} />
              </button>
            </div>
          )}
          {recommendation &&
            !locked &&
            !s.studio.privateSession &&
            (page === 'Home' || page === 'Byte' || page === 'Vocabulary') && (
              <div className="finish-strip" role="status">
                <span>
                  Byte noticed you changed “{recommendation.term}” to “{recommendation.preferred}” in{' '}
                  {recommendation.count} dictations. Remember this spelling?
                </span>
                <button
                  className="button primary"
                  disabled={busy}
                  onClick={() =>
                    void run(async () => {
                      const { term, preferred, category, notes } = recommendation;
                      if (!data.vocabulary.some((w) => w.term.toLowerCase() === term.toLowerCase()))
                        await api('vocabulary.save', { term, preferred, category, notes });
                      suggest(undefined);
                      counts.current.clear();
                      await refresh();
                    }, 'Vocabulary updated')
                  }
                >
                  Remember
                </button>
                <button
                  onClick={() => {
                    suggest(undefined);
                    counts.current.clear();
                  }}
                >
                  Dismiss
                </button>
              </div>
            )}
          {page !== 'Home' && (!inactive(snapshot) || snapshot.error || snapshot.warning) && result}
          {page !== 'Home' && snapshot.text && inactive(snapshot) && !snapshot.warning && !snapshot.error && (
            <button className="review-link" onClick={() => go('Home')}>
              Review latest dictation <ChevronRight size={14} />
            </button>
          )}
          {page === 'Home' && (
            <>
              <section className="console">
                <div className={'stage' + (recording ? ' listening' : '')}>
                  <Signal active={recording} level={level} />
                  <div className="stage-content">
                    <div className="eyebrow">
                      <AudioLines size={17} />
                      {recording
                        ? formatTime(duration)
                        : missing
                          ? 'Local speech recognition'
                          : s.localOnly
                            ? 'On this device'
                            : engine}
                    </div>
                    <h2>
                      {!inactive(snapshot)
                        ? recording
                          ? 'Listening…'
                          : stateLabels[snapshot.state]
                        : missing
                          ? loading
                            ? 'Downloading ' + display(download.model) + '…'
                            : 'Set up ' + engine
                          : 'Ready to dictate'}
                    </h2>
                    <div className="row">
                      {missing && inactive(snapshot) ? (
                        <>
                          <Button
                            className="record"
                            disabled={loading || busy}
                            onClick={() =>
                              void run(async () => {
                                await api('model.download', { name: s.localModel });
                                await refresh();
                              }, 'Model download started')
                            }
                          >
                            <Download size={17} />
                            {loading ? 'Downloading…' : 'Download model'}
                          </Button>
                          <button className="choose" onClick={() => go('Settings', 'Speech')}>
                            {loading
                              ? download.files + ' of ' + (download.total || '…') + ' files'
                              : 'Choose model'}{' '}
                            <ChevronRight size={14} />
                          </button>
                        </>
                      ) : (
                        <>
                          <Button
                            className="record"
                            disabled={!inactive(snapshot) && !recording}
                            title={s.shortcutMode === 'toggle' ? shortcutLabel(s.shortcut) : undefined}
                            onClick={toggleRecord}
                          >
                            {recording ? <Square size={14} fill="currentColor" /> : <Mic size={17} />}
                            {recording ? 'Finish dictation' : 'Start dictating'}
                          </Button>
                          {snapshot.hold === 'shortcut' ? (
                            <span className="shortcut">Release to finish · Esc to cancel</span>
                          ) : (
                            <HoldButton
                              snapshot={snapshot}
                              shortcut={data.shortcutError?.includes(holdKey) ? '' : holdKey}
                              onError={setNotice}
                            />
                          )}
                          {s.shortcutMode === 'toggle' &&
                            !snapshot.hold &&
                            !data.shortcutError?.includes(s.shortcut) && (
                              <span className="toggle-hint">
                                Start / stop <Keys value={s.shortcut} />
                              </span>
                            )}
                        </>
                      )}
                    </div>
                  </div>
                </div>
                {loading && missing && (
                  <progress
                    className="download-line"
                    aria-label="Model files downloaded"
                    max={download.total || 1}
                    value={download.total ? download.files : undefined}
                  />
                )}
                <div className="console-controls">
                  <label title={descriptions[s.mode]}>
                    <SlidersHorizontal size={15} />
                    <Select
                      label="Dictation mode"
                      value={s.mode}
                      options={modes}
                      onChange={(v) => void run(() => save({ ...s, mode: v as Mode }))}
                    />
                  </label>
                  <label>
                    <Globe2 size={15} />
                    <Select
                      label="Recognition language"
                      value={
                        s.speechProvider === 'local'
                          ? s.studio.codeSwitch
                            ? 'phrases'
                            : s.studio.region || (s.studio.mixed ? 'mixed' : language)
                          : language
                      }
                      options={
                        s.speechProvider === 'local'
                          ? [
                              'auto',
                              'en',
                              'hi',
                              'mixed',
                              'phrases',
                              'bn',
                              'gu',
                              'mr',
                              'ta',
                              'te',
                              'kn',
                              'ml',
                              'pa',
                              'ur',
                              'ne',
                            ]
                          : ['auto', 'en', 'hi']
                      }
                      onChange={(v) =>
                        void run(() =>
                          save({
                            ...s,
                            ...(s.speechProvider === 'local'
                              ? {
                                  studio: {
                                    ...s.studio,
                                    codeSwitch: v === 'phrases',
                                    mixed: v === 'mixed',
                                    region: (['auto', 'en', 'hi', 'mixed', 'phrases'].includes(v)
                                      ? ''
                                      : v) as Settings['studio']['region'],
                                    fast: v === 'phrases' || s.studio.fast,
                                  },
                                }
                              : {}),
                            language: (['auto', 'en', 'hi'].includes(v) ? v : 'auto') as Settings['language'],
                            modeConfigs: {
                              ...s.modeConfigs,
                              [s.mode]: { ...s.modeConfigs[s.mode], language: 'auto' },
                            },
                          }),
                        )
                      }
                    />
                  </label>
                  {s.speechProvider === 'local' && (
                    <button
                      className="quick-speed"
                      title="Fast mode preloads Whisper and processes speech as you talk. Accuracy mode uses your configured beam size."
                      aria-pressed={s.studio.fast}
                      disabled={!inactive(snapshot)}
                      onClick={() =>
                        void run(
                          () =>
                            save({
                              ...s,
                              studio: {
                                ...s.studio,
                                fast: !s.studio.fast,
                                warm: !s.studio.fast,
                                codeSwitch: s.studio.fast ? false : s.studio.codeSwitch,
                              },
                            }),
                          s.studio.fast
                            ? 'Accuracy mode enabled'
                            : 'Fast mode enabled. Whisper will preload at startup.',
                        )
                      }
                    >
                      <AudioLines size={15} />
                      {s.studio.fast ? 'Fast' : 'Accuracy'}
                    </button>
                  )}
                  <label className="output-choice" title="Local output style. Rewrites open for review.">
                    <TextCursorInput size={15} />
                    <select
                      aria-label="Output style"
                      value={s.studio.output}
                      disabled={busy || !inactive(snapshot)}
                      onChange={(e) => {
                        const output = e.target.value as Settings['studio']['output'];
                        void run(() => save({ ...s, studio: { ...s.studio, output } }));
                      }}
                    >
                      <option value="Original">As spoken</option>
                      <option value="Hinglish">Roman Hinglish</option>
                      <option value="Hindi">हिन्दी</option>
                      <option value="Professional English">English</option>
                      <option value="Technical Hinglish">Tech Hinglish</option>
                    </select>
                  </label>
                  <button onClick={() => go('Settings', 'General')}>
                    <Mic size={15} />
                    {s.microphone ? 'Selected microphone' : 'Default microphone'}
                    <ChevronRight size={13} />
                  </button>
                </div>
              </section>
              {s.studio.output !== 'Original' && (
                <div className="finish-strip">
                  {s.byteOllamaModel || s.enhancementProvider === 'ollama' ? (
                    <span>{s.studio.output} · Review each local rewrite before inserting</span>
                  ) : (
                    <button onClick={() => go('Settings', 'Byte')}>
                      Choose a local Ollama model to enable {s.studio.output} →
                    </button>
                  )}
                  <button
                    onClick={() =>
                      void run(() => save({ ...s, studio: { ...s.studio, output: 'Original' } }))
                    }
                  >
                    Use original
                  </button>
                </div>
              )}
              {missing && download.error && (
                <div role="alert" className="record-help">
                  <div>
                    <strong>Model download stopped</strong>
                    <p>
                      Check your connection and free disk space, then choose Download model again. You can
                      also select a smaller model.
                    </p>
                    <details>
                      <summary>Technical details</summary>
                      {download.error}
                    </details>
                  </div>
                  <Button onClick={() => go('Settings', 'Speech')}>Choose another model</Button>
                </div>
              )}
              {!missing && inactive(snapshot) && (
                <section className="delivery panel">
                  <TextCursorInput size={19} />
                  <div>
                    <strong>After transcription</strong>
                    <p>
                      {s.insertion === 'auto' ? (
                        <>
                          In a text field, {s.shortcutMode === 'hold' ? 'Hold' : 'Press'}{' '}
                          <Keys value={s.shortcut} />{' '}
                          {s.shortcutMode === 'hold'
                            ? 'while speaking, then release'
                            : 'to start and press again to stop'}
                          .
                        </>
                      ) : s.insertion === 'copy' ? (
                        'Your transcript goes to the clipboard. Press Ctrl + V where you want the text.'
                      ) : (
                        <>
                          Review your words here. To paste, focus your editor and press{' '}
                          <b>{shortcutLabel(s.pasteShortcut)}</b>.
                        </>
                      )}
                    </p>
                  </div>
                  <select
                    aria-label="After transcription"
                    value={s.insertion}
                    disabled={busy}
                    onChange={(e) => {
                      const insertion = e.target.value as Settings['insertion'];
                      void run(() => save({ ...s, insertion }), 'Insertion preference saved');
                    }}
                  >
                    <option value="auto">Insert automatically</option>
                    <option value="preview">Preview transcript</option>
                    <option value="copy">Copy to clipboard</option>
                  </select>
                </section>
              )}
              {result}
              {s.historyEnabled && (
                <>
                  <div className="section-heading">
                    <h2>Today</h2>
                    <small>
                      {new Date().toLocaleDateString(undefined, {
                        weekday: 'long',
                        month: 'short',
                        day: 'numeric',
                      })}
                    </small>
                  </div>
                  <div className="stat-row">
                    <Stat icon={<AudioLines />} label="Dictations" value={String(today.length)} />
                    <Stat
                      icon={<TextCursorInput />}
                      label="Words written"
                      value={today.reduce((n, d) => n + d.words, 0).toLocaleString()}
                    />
                    <Stat
                      icon={<Clock3 />}
                      label="Speaking time"
                      value={formatTime(today.reduce((n, d) => n + d.duration, 0))}
                    />
                  </div>
                </>
              )}
              <div className="section-heading">
                <h2>Recent dictations</h2>
                <button className="text-button" onClick={() => go('History')}>
                  View history <ArrowUpRight size={14} />
                </button>
              </div>
              <div className="panel recents">
                {data.history.length ? (
                  data.history.slice(0, 4).map((d) => (
                    <div className="recent" key={d.id}>
                      <div className="recent-icon">
                        <AudioLines size={17} />
                      </div>
                      <div>
                        <p>{d.final}</p>
                        <small>
                          {titles[d.mode]} · {d.words} words · {new Date(d.created).toLocaleString()}
                        </small>
                      </div>
                      <button
                        title="Copy dictation"
                        onClick={() =>
                          void run(() => api('clipboard.copy', { text: d.final }), 'Copied to clipboard')
                        }
                      >
                        <Copy size={16} />
                      </button>
                    </div>
                  ))
                ) : (
                  <Empty icon={<History size={21} />}>
                    <strong>{s.historyEnabled ? 'No dictations yet' : 'History is off'}</strong>
                    {s.historyEnabled
                      ? missing
                        ? 'Set up your speech model above to get started.'
                        : 'Try saying “Let’s meet tomorrow at three.”'
                      : 'Enable history in Privacy to save transcripts.'}
                  </Empty>
                )}
              </div>
            </>
          )}
          {page === 'Byte' && (
            <AssistantPage
              conversationStatus={wakeStatus}
              handsFree={
                <button
                  className="button hands-free"
                  aria-label={conversation ? 'Stop conversation' : 'Start hands-free chat'}
                  aria-pressed={conversation}
                  onClick={() => {
                    if (!eligible && !conversation) go('Settings', 'Byte');
                    else
                      void run(async () => {
                        await api('assistant.toggleConversation');
                      });
                  }}
                  disabled={!conversation && !inactive(snapshot)}
                  title={
                    conversation
                      ? 'Say “end the conversation” or press Esc here to stop.'
                      : eligible
                        ? background
                          ? 'Talk while using other apps. Say “end the conversation” to stop.'
                          : 'Talk to Byte without holding a key. Leaving this window ends the conversation.'
                        : 'Set up local speech and Ollama in Byte preferences'
                  }
                >
                  <Headphones size={16} />
                  {conversation ? 'Stop conversation' : eligible ? 'Hands-free' : 'Set up voice'}
                </button>
              }
              conversation={conversation}
              partial={partialReply}
              settings={s}
              active={!inactive(snapshot)}
              replies={replies}
              speaking={speaking}
              configure={() => go('Settings', 'Byte')}
              clear={() =>
                void run(async () => {
                  await api('assistant.clear');
                  setReplies([]);
                })
              }
              hold={(mode) => (
                <HoldButton
                  assistant={mode}
                  snapshot={snapshot}
                  shortcut={mode === 'chat' ? s.chatShortcut : s.actionShortcut}
                  onError={setNotice}
                />
              )}
            />
          )}
          <div hidden={page !== 'Studio'}>
            {(visitedStudio || page === 'Studio') && (
              <Suspense fallback={<p role="status">Opening Studio…</p>}>
                <Studio
                  active={page === 'Studio'}
                  locked={locked}
                  recording={!inactive(snapshot)}
                  data={data}
                  save={save}
                  input={studioInput}
                />
              </Suspense>
            )}
          </div>
          {page === 'History' && <HistoryView history={data.history} run={run} refresh={refresh} />}
          {page === 'Vocabulary' && <VocabularyView words={data.vocabulary} run={run} refresh={refresh} />}
          {page === 'AI Modes' && <ModesPage settings={s} save={save} run={run} />}
          {page === 'Providers' && <ProvidersPage data={data} save={save} run={run} refresh={refresh} />}
          {page === 'Settings' && (
            <SettingsPage
              pending={pending}
              stageChanges={stageChanges}
              blocked={!!(!inactive(snapshot) || locked || listen)}
              section={section}
              settings={s}
              health={data.health}
              save={save}
              run={run}
              refresh={refresh}
            />
          )}
          {page === 'Support & feedback' && (
            <Suspense fallback={<p role="status">Opening support…</p>}>
              <SupportPanel desktop />
            </Suspense>
          )}
          {page === 'Diagnostics' && <Diagnostics data={data} run={run} refresh={refresh} />}
        </main>
      </div>
      {toast}
    </div>
  );
}
type Run = (work: () => Promise<unknown>, success?: string) => Promise<void>;
type Save = (settings: Settings) => Promise<void>;
function Stat({
  label,
  value,
  detail,
  icon,
}: {
  label: string;
  value: string;
  detail?: string;
  icon?: ReactNode;
}) {
  return (
    <div className="stat">
      {icon && <span className="stat-icon">{icon}</span>}
      <div>
        <strong>{value}</strong>
        <small>{label}</small>
        {detail && <small>{detail}</small>}
      </div>
    </div>
  );
}

function HistoryPage({
  history,
  run,
  refresh,
}: {
  history: Dictation[];
  run: Run;
  refresh: () => Promise<void>;
}) {
  const [versions, showVersions] = useState<{ id: string; items: { created: string; original: string }[] }>();
  const [search, setSearch] = useState('');
  const [mode, setMode] = useState('all');
  const [date, setDate] = useState('');
  const [editing, setEditing] = useState('');
  const [text, setText] = useState('');
  const [remove, setRemove] = useState('');
  const [limit, expand] = useState(30);
  const filtered = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();
    if (!term && mode === 'all' && !date) return history;
    return history.filter(
      (d) =>
        (mode === 'all' || mode === d.mode) &&
        (!date || new Date(d.created).toLocaleDateString('sv-SE') === date) &&
        (!term ||
          d.final.toLocaleLowerCase().includes(term) ||
          d.original.toLocaleLowerCase().includes(term)),
    );
  }, [history, search, mode, date]);
  useEffect(() => expand(30), [search, mode, date]);
  return (
    <>
      <div className="toolbar">
        <label className="search">
          <Search size={16} />
          <input
            aria-label="Search dictations"
            placeholder="Search transcripts…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <Select label="Filter mode" value={mode} options={['all', ...modes]} onChange={setMode} />
        <input aria-label="Filter date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        {date && <Button onClick={() => setDate('')}>Clear date</Button>}
      </div>
      <div className="history-list">
        {filtered.slice(0, limit).map((d) => (
          <article className="panel history-entry" key={d.id}>
            <div className="section-heading">
              <span className="pill">{titles[d.mode]}</span>
              <small>
                {new Date(d.created).toLocaleString()} · {d.words} words
              </small>
            </div>
            {editing === d.id ? (
              <textarea aria-label="Edit transcript" value={text} onChange={(e) => setText(e.target.value)} />
            ) : (
              <p className="history-text">{d.final}</p>
            )}
            <details>
              <summary>Original transcript & processing</summary>
              <p>{d.original}</p>
              <Button
                onClick={() =>
                  void run(async () =>
                    showVersions({ id: d.id, items: await api('history.revisions', { id: d.id }) }),
                  )
                }
              >
                View earlier edits
              </Button>
              {versions?.id === d.id &&
                (versions.items.length ? (
                  versions.items.map((v, i) => (
                    <div key={i} className="history-text">
                      <small>Before {new Date(v.created).toLocaleString()}</small>
                      <p>{v.original}</p>
                      <Button
                        onClick={() => {
                          setEditing(d.id);
                          setText(v.original);
                        }}
                      >
                        Load version in editor
                      </Button>
                    </div>
                  ))
                ) : (
                  <small>No saved edits.</small>
                ))}
              {d.original !== d.final && (
                <Button
                  onClick={() => {
                    setEditing(d.id);
                    setText(d.original);
                  }}
                >
                  Restore original in editor
                </Button>
              )}
              <small>
                {d.provider} → {d.enhancement} · {d.language} · {formatTime(d.duration)}
              </small>
            </details>
            <div className="row actions">
              <Button
                onClick={() =>
                  void run(() => api('clipboard.copy', { text: d.final }), 'Copied to clipboard')
                }
              >
                <Copy size={14} />
                Copy
              </Button>
              <Button
                onClick={() =>
                  void run(async () => {
                    const message = await api<string>('text.insert', { text: d.final });
                    if (message) throw new Error(message);
                  })
                }
              >
                <ClipboardPaste size={14} />
                Reinsert
              </Button>
              {editing === d.id ? (
                <>
                  <Button
                    primary
                    onClick={() =>
                      void run(async () => {
                        await api('history.edit', { id: d.id, text });
                        showVersions(undefined);
                        setEditing('');
                        await refresh();
                      })
                    }
                  >
                    Save edit
                  </Button>
                  <Button onClick={() => setEditing('')}>Cancel</Button>
                </>
              ) : (
                <Button
                  onClick={() => {
                    setEditing(d.id);
                    setText(d.final);
                  }}
                >
                  <Pencil size={14} />
                  Edit
                </Button>
              )}
              <Button onClick={() => setRemove(remove === d.id ? '' : d.id)}>
                <Trash2 size={14} />
                Delete
              </Button>
              {remove === d.id && (
                <Button
                  primary
                  onClick={() =>
                    void run(async () => {
                      await api('history.delete', { id: d.id });
                      showVersions(undefined);
                      setRemove('');
                      await refresh();
                    })
                  }
                >
                  Confirm delete
                </Button>
              )}
            </div>
          </article>
        ))}
      </div>
      {filtered.length > limit && (
        <Button onClick={() => expand((n) => n + 30)}>Show more · {filtered.length - limit} remaining</Button>
      )}
      {!filtered.length && (
        <Empty icon={<History size={28} />}>
          {history.length ? (
            <>
              <p>No matching dictations.</p>
              <Button
                onClick={() => {
                  setSearch('');
                  setMode('all');
                  setDate('');
                }}
              >
                Clear filters
              </Button>
            </>
          ) : (
            'Your saved dictations will appear here.'
          )}
        </Empty>
      )}
    </>
  );
}
function VocabularyPage({ words, run, refresh }: { words: Word[]; run: Run; refresh: () => Promise<void> }) {
  const blank = { term: '', preferred: '', category: 'technical', notes: '' };
  const [word, setWord] = useState<Word>(blank);
  const [search, setSearch] = useState('');
  const [deleting, setDeleting] = useState<string>();
  const filtered = words.filter((w) =>
    (w.term + ' ' + w.preferred).toLowerCase().includes(search.toLowerCase()),
  );
  const file = useRef<HTMLInputElement>(null);
  return (
    <>
      <div className="info-strip">
        <BookOpen size={18} />
        <p>
          Teach the app your names and technical terms. Vocabulary guides Whisper; preferred spellings apply
          outside Verbatim mode.
        </p>
      </div>
      <div className="panel form-panel">
        <div className="form-grid">
          <Field label="Spoken or recognized term">
            <input
              value={word.term}
              onChange={(e) => setWord({ ...word, term: e.target.value })}
              placeholder="e.g. use effect"
            />
          </Field>
          <Field label="Preferred spelling">
            <input
              value={word.preferred}
              onChange={(e) => setWord({ ...word, preferred: e.target.value })}
              placeholder="useEffect"
            />
          </Field>
          <Field label="Category">
            <Select
              value={word.category}
              options={['technical', 'name', 'acronym', 'general']}
              onChange={(category) => setWord({ ...word, category })}
            />
          </Field>
          <Field label="Notes">
            <input value={word.notes} onChange={(e) => setWord({ ...word, notes: e.target.value })} />
          </Field>
        </div>
        <Button
          primary
          disabled={!word.term.trim() || !word.preferred.trim()}
          onClick={() =>
            void run(async () => {
              await api('vocabulary.save', word);
              setWord(blank);
              await refresh();
            })
          }
        >
          <Plus size={15} />
          {word.id ? 'Update entry' : 'Add to vocabulary'}
        </Button>
        {word.id && <Button onClick={() => setWord(blank)}>Cancel edit</Button>}
      </div>
      <div className="toolbar">
        <label className="search">
          <Search size={16} />
          <input
            placeholder="Find a word…"
            aria-label="Search vocabulary"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <Button onClick={() => void run(() => api('vocabulary.export'))}>
          <Download size={15} />
          Export
        </Button>
        <Button onClick={() => file.current?.click()}>Import JSON</Button>
        <input
          ref={file}
          type="file"
          accept=".json"
          hidden
          onChange={(e) => {
            const selected = e.target.files?.[0];
            if (selected)
              void run(async () => {
                if (selected.size > 2_000_000) throw new Error('Vocabulary file must be smaller than 2 MB.');
                await api('vocabulary.import', { words: JSON.parse(await selected.text()) });
                await refresh();
              });
            e.target.value = '';
          }}
        />
      </div>
      <div className="panel">
        {filtered.map((w) => (
          <div className="word-row" key={w.id}>
            <strong>{w.term}</strong>
            <ChevronRight size={14} />
            <span>{w.preferred}</span>
            <small>{w.category}</small>
            <button
              title="Edit word"
              onClick={() => {
                setWord(w);
                document.querySelector('.workspace')?.scrollTo(0, 0);
              }}
            >
              <Pencil size={15} />
            </button>
            {deleting === w.id ? (
              <>
                <button onClick={() => setDeleting(undefined)}>Cancel</button>
                <button
                  className="danger"
                  onClick={() =>
                    void run(async () => {
                      await api('vocabulary.delete', { id: w.id });
                      setDeleting(undefined);
                      if (word.id === w.id) setWord(blank);
                      await refresh();
                    })
                  }
                >
                  Confirm delete
                </button>
              </>
            ) : (
              <button title="Delete word" onClick={() => setDeleting(w.id)}>
                <Trash2 size={15} />
              </button>
            )}
          </div>
        ))}
        {!filtered.length && (
          <Empty>{words.length ? 'No matching terms.' : 'Add your first word above.'}</Empty>
        )}
      </div>
    </>
  );
}
function ModesPage({ settings, save, run }: { settings: Settings; save: Save; run: Run }) {
  const [draft, setDraft] = useState(settings);
  useEffect(() => setDraft((d) => ({ ...d, theme: settings.theme })), [settings.theme]);
  return (
    <>
      <div className="info-strip">
        <Sparkles size={18} />
        <p>
          Clean removes common fillers locally. Smart also groups transitions into paragraphs. Developer
          applies preferred spellings. For full AI editing, choose an enhancement provider.
        </p>
      </div>
      <div className="settings-grid">
        {modes.map((mode) => (
          <section className="panel form-panel" key={mode}>
            <h2>{titles[mode]}</h2>
            <p>{descriptions[mode]}</p>
            <Toggle
              label="Enable AI enhancement"
              detail={
                settings.enhancementProvider === 'none' ? 'Select a provider to use AI editing.' : undefined
              }
              checked={draft.modeConfigs[mode].enhance}
              onChange={(enhance) =>
                setDraft({
                  ...draft,
                  modeConfigs: { ...draft.modeConfigs, [mode]: { ...draft.modeConfigs[mode], enhance } },
                })
              }
            />
            <Field label="Language preference">
              <Select
                value={draft.modeConfigs[mode].language}
                options={['auto', 'en', 'hi']}
                onChange={(language) =>
                  setDraft({
                    ...draft,
                    modeConfigs: {
                      ...draft.modeConfigs,
                      [mode]: { ...draft.modeConfigs[mode], language: language as 'auto' | 'en' | 'hi' },
                    },
                  })
                }
              />
            </Field>
            <Field label="Additional style instructions">
              <textarea
                value={draft.modeConfigs[mode].prompt}
                maxLength={4000}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    modeConfigs: {
                      ...draft.modeConfigs,
                      [mode]: { ...draft.modeConfigs[mode], prompt: e.target.value },
                    },
                  })
                }
                placeholder="Optional preferences, such as short paragraphs."
              />
            </Field>
          </section>
        ))}
      </div>
      <Button primary onClick={() => void run(() => save(draft), 'Mode preferences saved')}>
        Save mode preferences
      </Button>
    </>
  );
}

function ProvidersPage({
  data,
  save,
  run,
  refresh,
}: {
  data: InitData;
  save: Save;
  run: Run;
  refresh: () => Promise<void>;
}) {
  const [draft, setDraft] = useState(data.settings);
  useEffect(() => setDraft((d) => ({ ...d, theme: data.settings.theme })), [data.settings.theme]);
  const [provider, setProvider] = useState<ProviderId>('openai');
  const [key, setKey] = useState('');
  const [models, setModels] = useState<string[]>([]);
  const [connection, setConnection] = useState('');
  const chooseProvider = (id: string) => {
    setProvider(id as ProviderId);
    setModels([]);
    setConnection('');
    setKey('');
  };
  const updateModel = (kind: string, id: string, model: string) =>
    setDraft({ ...draft, providerModels: { ...draft.providerModels, [`${kind}.${id}`]: model } });
  const month = new Date().toISOString().slice(0, 7);
  const usage = data.usage.filter((u) => u.created.startsWith(month));
  return (
    <>
      <div className="info-strip">
        <ShieldCheck size={18} />
        <p>
          {draft.localOnly
            ? 'Local-only is enabled. Turn it off in Settings → Privacy before using or testing cloud providers.'
            : 'Cloud speech sends audio; cloud enhancement sends transcript text. Only selected providers receive your data.'}
        </p>
      </div>
      <div className="settings-grid">
        <section className="panel form-panel">
          <h2>Speech recognition</h2>
          <p>Turn your recording into a transcript.</p>
          <Field label="Speech provider">
            <Select
              value={draft.speechProvider}
              options={speechProviders}
              onChange={(v) => setDraft({ ...draft, speechProvider: v as Settings['speechProvider'] })}
            />
          </Field>
          {draft.speechProvider !== 'local' && (
            <Field label="Speech model">
              <input
                value={draft.providerModels[`speech.${draft.speechProvider}`] ?? ''}
                onChange={(e) => updateModel('speech', draft.speechProvider, e.target.value)}
                list="provider-models"
              />
            </Field>
          )}
        </section>
        <section className="panel form-panel">
          <h2>Text enhancement</h2>
          <p>Used for Byte Chat, writing help and optional dictation editing.</p>
          <Field label="Enhancement provider">
            <Select
              value={draft.enhancementProvider}
              options={enhancementProviders}
              onChange={(v) =>
                setDraft({ ...draft, enhancementProvider: v as Settings['enhancementProvider'] })
              }
            />
          </Field>
          {draft.enhancementProvider !== 'none' && (
            <Field
              label="Enhancement model"
              hint="Test the provider below to discover available models, then select a text model."
            >
              <input
                value={draft.providerModels[`enhancement.${draft.enhancementProvider}`] ?? ''}
                onChange={(e) => updateModel('enhancement', draft.enhancementProvider, e.target.value)}
                list="provider-models"
              />
            </Field>
          )}
        </section>
      </div>
      <Button primary onClick={() => void run(() => save(draft), 'Provider choices saved')}>
        Save provider choices
      </Button>
      <section className="panel form-panel spaced">
        <h2>Credentials & connection</h2>
        <div className="form-grid">
          <Field label="Provider">
            <Select value={provider} options={providerIds} onChange={chooseProvider} />
          </Field>
          {provider !== 'ollama' && (
            <Field
              label={data.keys[provider] ? 'Replace saved API key' : 'API key'}
              hint="Encrypted by Windows. Saved keys are never displayed."
            >
              <input
                type="password"
                autoComplete="off"
                value={key}
                onChange={(e) => setKey(e.target.value)}
                placeholder={data.keys[provider] ? 'Key is securely saved' : 'Paste your API key'}
              />
            </Field>
          )}
        </div>
        <div className="row">
          {provider !== 'ollama' && (
            <>
              <Button
                disabled={!key.trim()}
                onClick={() =>
                  void run(async () => {
                    await api('provider.key', { provider, key: key.trim() });
                    setKey('');
                    setModels([]);
                    setConnection('');
                    await refresh();
                  }, 'Key saved securely')
                }
              >
                Save key
              </Button>
              {data.keys[provider] && (
                <Button
                  onClick={() =>
                    void run(async () => {
                      await api('provider.key', { provider, key: '' });
                      setKey('');
                      setModels([]);
                      setConnection('');
                      await refresh();
                    }, 'Key removed')
                  }
                >
                  Remove key
                </Button>
              )}
            </>
          )}
          <Button
            onClick={() =>
              void run(async () => {
                setConnection('');
                setModels([]);
                const result = await api<string[]>('provider.test', { provider });
                setModels(result);
                setConnection(
                  `Connected. ${result.length ? `${result.length} models found.` : 'Credentials accepted.'}`,
                );
              })
            }
          >
            <Plug size={15} />
            Test connection & list models
          </Button>
        </div>
        {connection && <p className="success">{connection}</p>}
        {models.length > 0 && (
          <details>
            <summary>Available model IDs</summary>
            <p className="model-list">{models.join(', ')}</p>
          </details>
        )}
        <datalist id="provider-models">
          {models.map((model) => (
            <option key={model} value={model} />
          ))}
        </datalist>
      </section>
      <section className="panel form-panel spaced">
        <h2>Usage this month</h2>
        <div className="stat-row">
          <Stat
            label="Audio processed"
            value={`${(usage.reduce((n, u) => n + u.seconds, 0) / 60).toFixed(1)} min`}
            detail="Local and cloud combined"
          />
          <Stat
            label="Tokens reported"
            value={usage.reduce((n, u) => n + u.input_tokens + u.output_tokens, 0).toLocaleString()}
            detail="When returned by the provider"
          />
          <Stat
            label="Estimated cost (USD)"
            value={`$${usage.reduce((n, u) => n + (u.cost ?? 0), 0).toFixed(4)}`}
            detail={
              usage.some((u) => u.cost === null)
                ? 'Some calls have unknown cost'
                : 'Based on your configured rates'
            }
          />
        </div>
        <p>
          Rates are your estimates, not a provider invoice. Configure them in Settings. Provider-side spending
          limits offer stronger protection.
        </p>
      </section>
    </>
  );
}

function Microphone({
  settings,
  change,
  run,
}: {
  settings: Settings;
  change: (settings: Settings) => void;
  run: Run;
}) {
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [testing, setTesting] = useState(false);
  const [level, setLevel] = useState(0);
  const recorder = useRef(new Recorder());
  useEffect(() => {
    const list = () =>
      void navigator.mediaDevices
        .enumerateDevices()
        .then((devices) => setDevices(devices.filter((d) => d.kind === 'audioinput' && d.deviceId)))
        .catch(() => undefined);
    list();
    navigator.mediaDevices.addEventListener('devicechange', list);
    return () => navigator.mediaDevices.removeEventListener('devicechange', list);
  }, []);
  useEffect(
    () => () => {
      void recorder.current.cancel();
    },
    [],
  );
  return (
    <>
      <Field label="Microphone">
        <select
          value={settings.microphone}
          onChange={(e) => change({ ...settings, microphone: e.target.value })}
        >
          <option value="">System default microphone</option>
          {settings.microphone && !devices.some((d) => d.deviceId === settings.microphone) && (
            <option value={settings.microphone}>Saved device · check connection</option>
          )}
          {devices.map((device, index) => (
            <option key={device.deviceId} value={device.deviceId}>
              {device.label || `Microphone ${index + 1}`}
            </option>
          ))}
        </select>
      </Field>
      <div className="row">
        <Button
          onClick={() =>
            void run(async () => {
              const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
              stream.getTracks().forEach((t) => t.stop());
              setDevices(
                (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audioinput'),
              );
            })
          }
        >
          <Headphones size={15} />
          Find microphones
        </Button>
        <Button
          onClick={() =>
            void run(async () => {
              if (testing) {
                await recorder.current.cancel();
                setTesting(false);
                return;
              }
              await recorder.current.start(
                { ...settings, silenceStop: 0 },
                (next) => setLevel(next),
                () => {
                  void recorder.current.cancel();
                  setTesting(false);
                },
              );
              setTesting(true);
            })
          }
        >
          <Volume2 size={15} />
          {testing ? 'Stop test' : 'Test input level'}
        </Button>
      </div>
      {testing && (
        <div className="mic-test">
          <meter min="0" max="1" value={level} />
          <small>Input level: {Math.round(level * 100)}% · This test is not saved or transcribed.</small>
        </div>
      )}
    </>
  );
}
function Models({
  health,
  settings,
  change,
  run,
}: {
  health: Health;
  settings: Settings;
  change: (settings: Settings) => void;
  run: Run;
}) {
  const download = health.model.download;
  const [remove, setRemove] = useState('');
  return (
    <>
      <Field label="Local model">
        <Select
          value={settings.localModel}
          options={['tiny', 'base', 'small', 'medium']}
          onChange={(v) => change({ ...settings, localModel: v as Settings['localModel'] })}
        />
      </Field>
      <p className="muted">
        Small is recommended for a 4 GB GPU. Models are downloaded from Hugging Face only when you request
        them.
      </p>
      <div className="row">
        <span className="pill">
          {health.model.available.includes(settings.localModel) ? 'Downloaded' : 'Not downloaded'}
        </span>
        <Button
          disabled={download.state === 'downloading'}
          onClick={() =>
            void run(() => api('model.download', { name: settings.localModel }), 'Model download started')
          }
        >
          <Download size={15} />
          {health.model.available.includes(settings.localModel) ? 'Repair download' : 'Download model'}
        </Button>
        {health.model.loaded && (
          <Button onClick={() => void run(() => api('model.unload'), 'Model unloaded')}>Unload</Button>
        )}
        {health.model.available.includes(settings.localModel) &&
          (remove === settings.localModel ? (
            <>
              <Button onClick={() => setRemove('')}>Keep model</Button>
              <Button
                className="danger"
                onClick={() =>
                  void run(async () => {
                    await api('model.remove', { name: remove });
                    setRemove('');
                  }, 'Model files removed')
                }
              >
                Confirm removal
              </Button>
            </>
          ) : (
            <Button
              disabled={download.state === 'downloading'}
              onClick={() => setRemove(settings.localModel)}
            >
              Remove model
            </Button>
          ))}
      </div>
      {download.state === 'downloading' && (
        <p className="download-status">
          <RefreshCw className="spin" size={14} />
          Downloading {download.model}: {download.files} of {download.total || '?'} files complete. The
          weights file can take several minutes.
        </p>
      )}
      {download.error && <p className="error">{download.error}</p>}
    </>
  );
}
function SettingsPage({
  pending,
  stageChanges,
  blocked,
  section,
  settings,
  health,
  save,
  run,
  refresh,
}: {
  settings: Settings;
  health: Health;
  save: Save;
  run: Run;
  refresh: () => Promise<void>;
  blocked: boolean;
  section: string;
  pending: Partial<Settings>;
  stageChanges: (changes: Partial<Settings>) => void;
}) {
  const draft = { ...settings, ...pending };
  function setDraft(next: Settings) {
    stageChanges(
      Object.fromEntries(
        (Object.keys(next) as (keyof Settings)[])
          .filter((key) => JSON.stringify(next[key]) !== JSON.stringify(settings[key]))
          .map((key) => [key, next[key]]),
      ),
    );
  }
  const [clear, setClear] = useState(false);
  const [rateId, setRateId] = useState('speech.openai');
  const update = <K extends keyof Settings>(key: K, value: Settings[K]) =>
    setDraft({ ...draft, [key]: value });
  const rate = draft.rates[rateId] ?? { minute: 0, input: 0, output: 0 };
  return (
    <>
      {Object.keys(pending).length > 0 && (
        <div className="save-bar changes" role="status">
          <strong>Unsaved changes</strong>
          <Button onClick={() => setDraft(settings)}>Discard changes</Button>
          <Button
            primary
            onClick={() =>
              void run(async () => {
                await save(draft);
                stageChanges({});
              }, 'Settings saved')
            }
          >
            Save settings
          </Button>
        </div>
      )}
      {section === 'Tuning' && <VoiceTools s={draft} change={setDraft} health={health} blocked={blocked} />}
      <div className="settings-grid preferences">
        {section === 'Byte' && (
          <>
            <AssistantSettings s={draft} change={setDraft} />
            <section className="panel form-panel">
              <h2>Hands-free</h2>
              <label className="row">
                <input
                  type="checkbox"
                  style={{ width: 'auto' }}
                  checked={draft.backgroundConversation}
                  onChange={(e) => update('backgroundConversation', e.target.checked)}
                />
                Keep talking while using other apps
              </label>
              <small>
                Start with the shortcut or Byte’s Hands-free button. With background mode on, Byte can hear
                nearby voices even in the tray. Requires local speech and Ollama.
              </small>
              <ShortcutField
                binding="handsFreeShortcut"
                draft={draft}
                change={(v) => update('handsFreeShortcut', v)}
              />
              <small>
                Press once to start, again to stop. Say “end the conversation” while Byte is listening, or
                right-click the tray icon to stop. Ends after two idle minutes. Wake phrase listening is
                separate.
              </small>
              <h2>Voice shortcuts</h2>
              <small>Hold to speak, then release. These shortcuts never type into your active window.</small>
              {(['chatShortcut', 'actionShortcut'] as const).map((binding) => (
                <ShortcutField
                  key={binding}
                  binding={binding}
                  draft={draft}
                  change={(value) => update(binding, value)}
                />
              ))}
              <small>
                For general answers and writing help, choose a text enhancement provider and model in
                Providers. Select Ollama for local processing.
              </small>
            </section>
          </>
        )}
        {section === 'General' && (
          <>
            <section className="panel form-panel">
              <h2>General & appearance</h2>
              <Field label="Theme">
                <Select
                  value={draft.theme}
                  options={['system', 'light', 'dark']}
                  onChange={(v) => update('theme', v as Settings['theme'])}
                />
              </Field>
              <ByteSettings />
              <Toggle
                label="Dictation sounds"
                detail="Play short tones when recording starts, stops, finishes or fails."
                checked={draft.soundEffects}
                onChange={(v) => update('soundEffects', v)}
              />
              {draft.soundEffects && (
                <Button onClick={() => void playCue('RECORDING')}>
                  <Volume2 size={15} /> Preview start sound
                </Button>
              )}
              <Toggle
                label="Keep running in the tray"
                detail="Closing the window keeps global dictation available."
                checked={draft.trayOnClose}
                onChange={(v) => update('trayOnClose', v)}
              />
              <Toggle
                label="Start with Windows"
                detail="Applied by the installed application."
                checked={draft.autoStart}
                onChange={(v) => update('autoStart', v)}
              />
              <Toggle
                label="Completion notifications"
                checked={draft.notifications}
                onChange={(v) => update('notifications', v)}
              />
            </section>
            <section className="panel form-panel">
              <h2>Microphone & audio</h2>
              <Microphone settings={draft} change={setDraft} run={run} />
              <Toggle
                label="Noise suppression"
                detail="Optional browser processing; may affect speech detail."
                checked={draft.noiseSuppression}
                onChange={(v) => update('noiseSuppression', v)}
              />
              <Field
                label="Stop after silence (seconds)"
                hint="0 disables automatic silence stop. The 3-minute limit can be extended in Studio for local-only dictation."
              >
                <input
                  type="number"
                  min="0"
                  max="30"
                  value={draft.silenceStop}
                  onChange={(e) => update('silenceStop', Number(e.target.value))}
                />
              </Field>
            </section>
          </>
        )}
        {section === 'Shortcuts' && (
          <>
            <section className="panel form-panel">
              <h2>Keyboard shortcuts</h2>
              <ShortcutMode value={draft.shortcutMode} change={(v) => update('shortcutMode', v)} />
              {(
                [
                  'shortcut',
                  'pushShortcut',
                  'chatShortcut',
                  'actionShortcut',
                  'openShortcut',
                  'pasteShortcut',
                  'rewriteShortcut',
                  'handsFreeShortcut',
                  'undoShortcut',
                  'centerShortcut',
                ] as const
              ).map((binding) => (
                <ShortcutField
                  key={binding}
                  binding={binding}
                  draft={draft}
                  change={(value) => update(binding, value)}
                />
              ))}
              <small>Select a shortcut and press the keys together. Save settings to apply changes.</small>
            </section>
            <section className="panel form-panel">
              <h2>Text insertion</h2>
              <Field label="After transcription">
                <Select
                  value={draft.insertion}
                  options={['auto', 'preview', 'copy']}
                  onChange={(v) => update('insertion', v as Settings['insertion'])}
                />
              </Field>
              <Toggle
                label="Restore text clipboard after paste"
                detail="Keeps formatted content intact. Use Copy for multiline text and terminals."
                checked={draft.restoreClipboard}
                onChange={(v) => update('restoreClipboard', v)}
              />
              <p>
                Automatic insertion works when you start with your shortcut in a focused text field. If you
                switch windows, focus the field again and press {shortcutLabel(draft.pasteShortcut)}. Review
                flagged text and rewrites first. Use Copy for multiline text and terminals.
              </p>
            </section>
          </>
        )}
        {section === 'Speech' && (
          <>
            <section className="panel form-panel">
              <h2>Local speech recognition</h2>
              <Models health={health} settings={draft} change={setDraft} run={run} />
              <div className="form-grid">
                <Field label="Compute device">
                  <Select
                    value={draft.device}
                    options={['auto', 'cpu']}
                    onChange={(v) => update('device', v as Settings['device'])}
                  />
                </Field>
                <Field label="Language">
                  <Select
                    value={draft.language}
                    options={['auto', 'en', 'hi']}
                    onChange={(v) => update('language', v as Settings['language'])}
                  />
                </Field>
                <Field label="Beam size">
                  <input
                    type="number"
                    min="1"
                    max="10"
                    value={draft.beamSize}
                    onChange={(e) => update('beamSize', Number(e.target.value))}
                  />
                </Field>
                <Field label="Temperature">
                  <input
                    type="number"
                    min="0"
                    max="1"
                    step="0.1"
                    value={draft.temperature}
                    onChange={(e) => update('temperature', Number(e.target.value))}
                  />
                </Field>
              </div>
              <Toggle
                label="Filter silence with VAD"
                checked={draft.vad}
                onChange={(v) => update('vad', v)}
              />
            </section>
          </>
        )}
        {section === 'Privacy' && (
          <>
            <section className="panel form-panel">
              <h2>Privacy & storage</h2>
              <Toggle
                label="Local-only mode"
                detail="Blocks cloud requests and connection tests. Explicit model downloads remain available."
                checked={draft.localOnly}
                onChange={(v) => update('localOnly', v)}
              />
              <Toggle
                label="Save dictation history"
                detail="Audio is never saved to disk. Failed recordings remain in memory for retry until discarded or exit."
                checked={draft.historyEnabled}
                onChange={(v) => update('historyEnabled', v)}
              />
              <Field label="Keep history for (days)" hint="0 keeps history until manually deleted.">
                <input
                  type="number"
                  min="0"
                  max="3650"
                  value={draft.retentionDays}
                  onChange={(e) => update('retentionDays', Number(e.target.value))}
                />
              </Field>
              <div className="row">
                <Button onClick={() => void run(() => api('data.export'))}>Export personal data</Button>
                <Button onClick={() => setClear(!clear)}>Delete all history</Button>
              </div>
              {clear && (
                <div className="warning">
                  <p>This permanently removes all saved dictations and corrections.</p>
                  <Button
                    onClick={() =>
                      void run(async () => {
                        await api('history.delete');
                        setClear(false);
                        await refresh();
                      }, 'History deleted')
                    }
                  >
                    Confirm deletion
                  </Button>
                  <Button onClick={() => setClear(false)}>Keep history</Button>
                </div>
              )}
            </section>
          </>
        )}
        {section === 'Usage' && (
          <>
            <section className="panel form-panel">
              <h2>Enhancement limits</h2>
              <Field label="Maximum output tokens">
                <input
                  type="number"
                  min="64"
                  max="8192"
                  value={draft.maxOutput}
                  onChange={(e) => update('maxOutput', Number(e.target.value))}
                />
              </Field>
              <Field label="Provider timeout (seconds)">
                <input
                  type="number"
                  min="5"
                  max="180"
                  value={draft.timeoutSeconds}
                  onChange={(e) => update('timeoutSeconds', Number(e.target.value))}
                />
              </Field>
              <Field
                label="Monthly estimated cloud limit (USD)"
                hint="0 disables the local budget gate. Configure rates to use this limit."
              >
                <input
                  type="number"
                  min="0"
                  max="10000"
                  step="0.01"
                  value={draft.monthlyLimit}
                  onChange={(e) => update('monthlyLimit', Number(e.target.value))}
                />
              </Field>
            </section>
            <section className="panel form-panel">
              <h2>Your estimated provider rates</h2>
              <p>Enter verified rates from your provider. No current pricing is assumed.</p>
              <Field label="Operation / provider">
                <Select
                  value={rateId}
                  options={[
                    ...speechProviders.filter((p) => p !== 'local').map((p) => `speech.${p}`),
                    ...enhancementProviders
                      .filter((p) => !['none', 'ollama'].includes(p))
                      .map((p) => `enhancement.${p}`),
                  ]}
                  onChange={setRateId}
                />
              </Field>
              {(rateId.startsWith('speech') ? (['minute'] as const) : (['input', 'output'] as const)).map(
                (key) => (
                  <Field
                    key={key}
                    label={key === 'minute' ? 'USD per audio minute' : `USD per million ${key} tokens`}
                  >
                    <input
                      type="number"
                      min="0"
                      step="0.001"
                      value={rate[key]}
                      onChange={(e) =>
                        update('rates', {
                          ...draft.rates,
                          [rateId]: { ...rate, [key]: Number(e.target.value) },
                        })
                      }
                    />
                  </Field>
                ),
              )}
            </section>
          </>
        )}
      </div>
    </>
  );
}
function Diagnostics({ data, run, refresh }: { data: InitData; run: Run; refresh: () => Promise<void> }) {
  const rows = [
    ['Application', `BolKe Type ${data.version}`],
    ['Local service', data.health.ok ? 'Connected over authenticated loopback' : 'Unavailable'],
    ['Python', data.health.python],
    ['Database', data.health.database],
    ['Model loaded', data.health.model.loaded ?? 'None — loaded on first transcription'],
    ['Detected CUDA devices', String(data.health.model.gpuCount)],
    [
      'GPU inference',
      data.health.model.gpuFailed
        ? 'Fallback to CPU'
        : data.health.model.device === 'cuda'
          ? 'Active · FP16'
          : 'Inactive',
    ],
    ['Inference device', data.health.model.loading ? 'Loading…' : data.health.model.device],
    ['Downloaded models', data.health.model.available.join(', ') || 'None'],
    [
      'Cloud access',
      data.settings.localOnly ? 'Blocked by local-only mode' : 'Enabled for selected providers',
    ],
    ['Credential storage', 'Windows DPAPI via Electron safeStorage'],
  ];
  return (
    <section className="panel form-panel">
      <h2>System health</h2>
      <dl className="diagnostics">
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <p>
        GPU and CUDA compatibility are determined during actual inference. Automatic mode falls back to CPU if
        the required runtime cannot load.
      </p>
      <div className="row">
        <Button onClick={() => void run(refresh)}>
          <RefreshCw size={15} />
          Refresh
        </Button>
        <Button
          onClick={() =>
            void run(async () => {
              await api('service.restart');
              await refresh();
            }, 'Local service restarted')
          }
        >
          Restart local service
        </Button>
        <Button onClick={() => void run(() => api('data.export'))}>Export personal data</Button>
      </div>
      <p className="muted">
        Diagnostics do not expose API keys or dictated text. Errors appear with the current operation.
      </p>
      <details>
        <summary>Recent sanitized events</summary>
        <pre className="model-list">
          {data.diagnostics
            ?.map((entry) => `${entry.time}  ${entry.event}${entry.state ? ` · ${entry.state}` : ''}`)
            .join('\n') || 'No events yet.'}
        </pre>
      </details>
    </section>
  );
}
async function checkInput() {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  let context: AudioContext | undefined;
  try {
    context = new AudioContext();
    const meter = context.createAnalyser();
    meter.fftSize = 1024;
    context.createMediaStreamSource(stream).connect(meter);
    await context.resume();
    const samples = new Float32Array(meter.fftSize);
    let audible = 0;
    for (let i = 0; i < 24; i++) {
      await new Promise((resolve) => setTimeout(resolve, 50));
      meter.getFloatTimeDomainData(samples);
      if (samples.some((x) => Math.abs(x) > 0.025)) audible++;
    }
    return { mic: stream.getAudioTracks()[0]?.label || 'System microphone', audible: audible >= 2 };
  } finally {
    stream.getTracks().forEach((t) => t.stop());
    void context?.close().catch(() => undefined);
  }
}
function Onboarding({
  result,
  settings,
  health,
  updateHealth,
  save,
  run,
  snapshot,
}: {
  settings: Settings;
  health: Health;
  updateHealth: (health: Health) => void;
  save: Save;
  run: Run;
  snapshot: Snapshot;
  result: ReactNode;
}) {
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState(settings);
  const [checking, check] = useState(false);
  const [quick, ready] = useState<{
    mic: string;
    voice: string;
    keys: string[];
    ram: number;
    gpu: boolean;
    audible: boolean;
  } | null>(null);
  const [setupIssue, setSetupIssue] = useState('');
  const [waiting, wait] = useState(false);
  const model = draft.localModel;
  const installed = health.model.available.includes(model);
  const download = health.model.download;
  const prepare = async () => {
    check(true);
    setSetupIssue('');
    try {
      const { mic, audible } = await checkInput();
      const [hardware, voices, info] = await Promise.all([
        api<{ ram: number }>('studio.hardware'),
        api<string[]>('assistant.voices').catch(() => []),
        api<InitData>('init'),
      ]);
      const voice = chooseVoice(voices, draft.byteVoice);
      const next: Settings = {
        ...draft,
        localOnly: true,
        speechProvider: 'local',
        device: 'auto',
        microphone: '',
        localModel: chooseModel(
          health.model.available,
          health.model.gpuCount > 0 && !health.model.gpuFailed,
          hardware.ram,
        ),
        byteVoice: voice,
        byteLanguage: 'en',
        shortcutMode: 'hold',
        studio: { ...draft.studio, fast: true, warm: true, live: !draft.studio.privateSession },
      };
      const keys: string[] = [];
      const conflicts = info.shortcutError?.split(': ')[1]?.split(', ') ?? [];
      let f = 1;
      for (const key of [
        'shortcut',
        'pushShortcut',
        'chatShortcut',
        'actionShortcut',
        'openShortcut',
        'pasteShortcut',
        'rewriteShortcut',
        'handsFreeShortcut',
        'undoShortcut',
        'centerShortcut',
      ] as const) {
        if (!next[key] || !conflicts.includes(next[key])) continue;
        let alt = '';
        do {
          alt = 'Control+Alt+Shift+F' + f++;
        } while (Object.values(next).includes(alt));
        keys.push(shortcutLabel(next[key]) + ' → ' + shortcutLabel(alt));
        next[key] = alt;
      }
      setDraft(next);
      ready({
        mic,
        voice: voice || 'Windows default',
        keys,
        ram: hardware.ram,
        gpu: health.model.gpuCount > 0 && !health.model.gpuFailed,
        audible,
      });
    } catch (e) {
      setSetupIssue(
        e instanceof DOMException
          ? microphoneIssue(e)
          : e instanceof Error
            ? e.message
            : 'Check the microphone and try again.',
      );
    } finally {
      check(false);
    }
  };
  useEffect(() => {
    if (!waiting || !quick || step !== 0) return;
    if (!installed && download.state !== 'downloading') {
      wait(false);
      setSetupIssue(download.error || 'Download interrupted. Choose Download again to resume.');
      return;
    }
    if (!installed) return;
    wait(false);
    void run(async () => {
      await save(draft);
      setStep(6);
    });
  }, [waiting, installed, step, quick, download]);
  const steps = [
    'Welcome',
    'Microphone',
    'Local model',
    'Providers',
    'Your mode',
    'Shortcut',
    'Try it',
    'Ready',
  ];
  return (
    <section className="onboarding">
      <aside>
        <Brand />
        <nav>
          {steps.map((name, i) => (
            <button
              key={name}
              aria-current={i === step ? 'step' : undefined}
              aria-label={'Onboarding: ' + name}
              disabled={checking || !inactive(snapshot)}
              onClick={() => {
                wait(false);
                ready(null);
                setStep(i);
              }}
            >
              <span>{i + 1}</span>
              {name}
            </button>
          ))}
        </nav>
      </aside>
      <div className="guide" key={step}>
        <progress
          className="setup-progress"
          max={steps.length}
          value={step + 1}
          aria-label="Setup progress"
        />
        <div className="eyebrow">
          Setup · {step + 1} of {steps.length}
        </div>
        <h1>
          {
            [
              'Welcome to BolKe Type',
              'Check your microphone',
              'Choose a Whisper model',
              'Choose speech recognition',
              'Choose a writing mode',
              'Set your shortcut',
              'Try a dictation',
              'You’re ready to dictate',
            ][step]
          }
        </h1>
        {step === 0 && (
          <section className="quick-setup" aria-live="polite">
            {!quick ? (
              <>
                <h2>Let’s check your setup</h2>
                <p>
                  Say “Hello Byte” when you start the check. We’ll test the microphone and recommend a local
                  speech model for your PC. No audio is saved.
                </p>
                {setupIssue && (
                  <div className="warning" role="alert">
                    {setupIssue} <Button onClick={() => setStep(1)}>Choose microphone</Button>
                  </div>
                )}
                <Button primary disabled={checking || !inactive(snapshot)} onClick={() => void run(prepare)}>
                  <Mic size={16} />
                  {checking ? 'Say “Hello Byte”…' : 'Check my setup'}
                </Button>
                <small>Prefer to choose each setting? Select Continue below.</small>
              </>
            ) : (
              <>
                <h2>Recommended for this PC</h2>
                <dl>
                  {[
                    ['Your PC', quick.ram + ' GB RAM · ' + (quick.gpu ? 'GPU available' : 'CPU processing')],
                    ['Microphone', quick.mic],
                    [
                      'Offline speech',
                      'Whisper ' + display(model) + (installed ? ' · Installed' : ' · Download required'),
                    ],
                    ['Hold to talk', shortcutLabel(draft.shortcut)],
                    ['Byte voice', quick.voice],
                    [
                      'Delivery',
                      draft.insertion === 'auto'
                        ? 'Insert into the focused field'
                        : draft.insertion === 'copy'
                          ? 'Copy to clipboard'
                          : 'Review first',
                    ],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>{value}</dd>
                    </div>
                  ))}
                </dl>
                {!quick.audible && (
                  <div className="finish-strip">
                    <span>No clear input during the check. Try speaking closer to the mic.</span>
                    <Button
                      disabled={checking || waiting}
                      onClick={() => {
                        ready(null);
                        void run(prepare);
                      }}
                    >
                      Test again
                    </Button>
                  </div>
                )}
                {draft.byteSpeak && (
                  <Button
                    disabled={waiting || !inactive(snapshot)}
                    onClick={() =>
                      void run(() =>
                        api('assistant.previewVoice', {
                          byteVoice: draft.byteVoice,
                          byteSpeed: draft.byteSpeed,
                          bytePitch: draft.bytePitch,
                        }),
                      )
                    }
                  >
                    <Volume2 size={15} />
                    Hear Byte
                  </Button>
                )}
                {download.state === 'downloading' && (
                  <progress
                    aria-label="Model download"
                    max={download.total || 1}
                    value={download.total ? download.files : undefined}
                  />
                )}
                {health.model.available.includes(draft.localModel) && (
                  <VoiceSetup s={draft} change={setDraft} health={health} blocked={!inactive(snapshot)} />
                )}
                {quick.keys.length > 0 && (
                  <small>Conflicting shortcuts will change · {quick.keys.join(' · ')}</small>
                )}
                <small>
                  Fast mode · Model preloading · {draft.studio.live ? 'Live text' : 'Private session'} ·{' '}
                  {draft.insertion === 'auto' ? 'Auto insert' : display(draft.insertion)}
                </small>
                {(setupIssue || download.error) && !installed && !waiting && (
                  <p role="alert">{setupIssue || download.error} Check your connection and retry.</p>
                )}
                <Button
                  primary
                  disabled={waiting || download.state === 'downloading' || !inactive(snapshot)}
                  onClick={() =>
                    void run(async () => {
                      if (installed) {
                        await save(draft);
                        setStep(6);
                        return;
                      }
                      setSetupIssue('');
                      await api('model.download', { name: model });
                      const status = await api<Health>('health');
                      updateHealth(status);
                      if (status.model.download.state === 'failed') throw Error(status.model.download.error);
                      if (status.model.available.includes(model)) {
                        await save(draft);
                        setStep(6);
                      } else wait(true);
                    })
                  }
                >
                  {download.state === 'downloading'
                    ? 'Downloading ' +
                      display(download.model) +
                      ' · ' +
                      download.files +
                      ' of ' +
                      (download.total || '…')
                    : installed
                      ? 'Apply and try dictation'
                      : 'Download from Hugging Face and try'}
                </Button>
                <Button
                  disabled={waiting}
                  onClick={() => {
                    ready(null);
                    setDraft(settings);
                  }}
                >
                  Reset recommendations
                </Button>
              </>
            )}
          </section>
        )}
        {step === 1 && <Microphone settings={draft} change={setDraft} run={run} />}
        {step === 2 && <Models health={health} settings={draft} change={setDraft} run={run} />}
        {step === 3 && (
          <>
            <Field label="Speech provider">
              <Select
                value={draft.speechProvider}
                options={speechProviders}
                onChange={(v) => setDraft({ ...draft, speechProvider: v as Settings['speechProvider'] })}
              />
            </Field>
            <p>
              Local Whisper needs no account. To use cloud speech later, configure a key in Providers and
              explicitly disable local-only mode in Settings.
            </p>
          </>
        )}
        {step === 4 && (
          <>
            <Field label="Default dictation mode">
              <Select
                value={draft.mode}
                options={modes}
                onChange={(v) => setDraft({ ...draft, mode: v as Mode })}
              />
            </Field>
            <Field
              label="After transcription"
              hint="Automatic insertion types into the app where you start dictation. It never presses Send."
            >
              <Select
                options={['auto', 'preview', 'copy']}
                value={draft.insertion}
                onChange={(v) => setDraft({ ...draft, insertion: v as Settings['insertion'] })}
              />
            </Field>
          </>
        )}
        {step === 5 && (
          <>
            <ShortcutMode
              value={draft.shortcutMode}
              change={(shortcutMode) => setDraft({ ...draft, shortcutMode })}
            />
            {(['shortcut', 'pushShortcut'] as const).map((binding) => (
              <ShortcutField
                key={binding}
                binding={binding}
                draft={draft}
                change={(value) => setDraft({ ...draft, [binding]: value })}
              />
            ))}
          </>
        )}
        {step === 6 && (
          <>
            <p>
              {draft.speechProvider === 'local' && !health.model.available.includes(draft.localModel)
                ? 'Download your model in step 3 before recording, or continue and set it up later.'
                : 'Say a short sentence, then stop. Your transcript will appear below.'}
            </p>
            <Button
              disabled={
                (!inactive(snapshot) && snapshot.state !== 'RECORDING') ||
                (inactive(snapshot) &&
                  draft.speechProvider === 'local' &&
                  !health.model.available.includes(draft.localModel))
              }
              onClick={() =>
                void run(async () => {
                  if (inactive(snapshot)) await save(draft);
                  await api('record.toggle');
                })
              }
            >
              <Mic size={15} />
              {snapshot.state === 'RECORDING' ? 'Stop sample dictation' : 'Start sample dictation'}
            </Button>
          </>
        )}
        {step === 6 && snapshot.state === 'COMPLETED' && snapshot.text && (
          <div className="finish-strip" role="status">
            <strong>First transcript ready</strong>
            <Button primary onClick={() => setStep(7)}>
              Use my setup
            </Button>
          </div>
        )}
        {step === 7 && (
          <p>
            Try it in Notepad. Click a blank line and {draft.shortcutMode === 'hold' ? 'hold' : 'press'}{' '}
            {shortcutLabel(draft.shortcut)}
            {draft.shortcutMode === 'hold'
              ? ' while speaking, then release to transcribe.'
              : ' to start and again to stop.'}{' '}
            {draft.insertion === 'auto'
              ? 'Keep the field focused until your text appears.'
              : draft.insertion === 'copy'
                ? 'Press Ctrl + V to paste your text.'
                : 'Check the transcript in Home before inserting.'}
          </p>
        )}
        <div className={step === 6 ? 'sample-step' : ''}>{result}</div>
        <div className="onboarding-actions">
          <Button
            disabled={checking || !inactive(snapshot)}
            primary={step === 7}
            onClick={() => void run(() => save({ ...draft, onboarded: true }))}
          >
            {step === 7 ? 'Finish setup' : 'Set up later'}
          </Button>
          {step > 0 && (
            <Button disabled={!inactive(snapshot)} onClick={() => setStep(step - 1)}>
              Back
            </Button>
          )}
          {step < 7 && (
            <Button
              primary={!quick || step !== 0}
              disabled={waiting || checking || !inactive(snapshot)}
              onClick={() =>
                void run(async () => {
                  await save(draft);
                  setStep(step + 1);
                })
              }
            >
              Continue <ChevronRight size={15} />
            </Button>
          )}
        </div>
      </div>
    </section>
  );
}
