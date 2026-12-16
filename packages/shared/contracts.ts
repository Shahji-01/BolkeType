import { contactSchema } from './support';
import { studioSchema, styleSchema } from './studio';
import { z } from 'zod';

export const modes = ['verbatim', 'clean', 'smart', 'developer'] as const;
export type Mode = (typeof modes)[number];
export const speechProviders = ['local', 'openai', 'deepgram', 'groq'] as const;
export const enhancementProviders = [
  'none',
  'ollama',
  'openai',
  'anthropic',
  'gemini',
  'xai',
  'deepseek',
] as const;
export const providerIds = [
  'openai',
  'deepgram',
  'groq',
  'ollama',
  'anthropic',
  'gemini',
  'xai',
  'deepseek',
] as const;
export type ProviderId = (typeof providerIds)[number];
export const modelId = z
  .string()
  .max(150)
  .regex(/^[\w.\-:/]*$/);
export const modeConfig = z.object({
  enhance: z.boolean(),
  prompt: z.string().max(4000),
  language: z.enum(['auto', 'en', 'hi']),
});
export const rateSchema = z.object({
  minute: z.number().min(0),
  input: z.number().min(0),
  output: z.number().min(0),
});
export type AssistantMode = 'chat' | 'actions';
export const draftSchema = z
  .object({
    channel: z.enum(['email', 'whatsapp']),
    to: z.string().trim().max(254),
    subject: z.string().trim().max(160),
    body: z.string().trim().max(4000),
  })
  .strict();
export type MessageDraft = z.infer<typeof draftSchema>;
export type ByteReply = { question: string; answer: string; draft?: MessageDraft; mode: AssistantMode };
export const settingsSchema = z
  .object({
    studio: studioSchema.default(() => studioSchema.parse({})),
    rewriteShortcut: z.string().max(80).default(''),
    handsFreeShortcut: z.string().max(80).default('Control+Alt+B'),
    backgroundConversation: z.boolean().default(false),
    centerShortcut: z.string().max(80).default(''),
    undoShortcut: z.string().max(80).default(''),
    onboarded: z.boolean(),
    theme: z.enum(['system', 'light', 'dark']),
    localOnly: z.boolean(),
    speechProvider: z.enum(speechProviders),
    enhancementProvider: z.enum(enhancementProviders),
    mode: z.enum(modes),
    localModel: z.enum(['tiny', 'base', 'small', 'medium']),
    device: z.enum(['auto', 'cpu']),
    language: z.enum(['auto', 'en', 'hi']),
    beamSize: z.number().int().min(1).max(10),
    temperature: z.number().min(0).max(1),
    vad: z.boolean(),
    microphone: z.string().max(300),
    noiseSuppression: z.boolean(),
    silenceStop: z.number().min(0).max(30),
    shortcutMode: z.enum(['hold', 'toggle']),
    soundEffects: z.boolean(),
    chatShortcut: z.string().max(80),
    actionShortcut: z.string().max(80),
    outlookSend: z.boolean(),
    whatsappId: z.string().regex(/^([0-9]{5,30})?$/),
    whatsappVersion: z.string().regex(/^v[0-9]{1,3}\.0$/),
    byteSpeak: z.boolean(),
    byteSpeed: z.number().min(0.75).max(1.4).default(1),
    bytePitch: z.number().min(-4).max(4).default(0),
    byteRemember: z.boolean().default(false),
    byteInput: z.enum(['auto', 'en', 'hi', 'hinglish']).default('auto'),
    byteInterrupt: z.boolean().default(false),
    byteWake: z.boolean().default(false),
    usageAnalytics: z.boolean().default(false),
    autoUpdate: z.boolean().default(false),
    byteOllamaModel: z.string().trim().max(150).default(''),
    byteVoice: z.string().max(200),
    byteLanguage: z.enum(['auto', 'en', 'hi', 'hinglish']),
    byteStyle: z.enum(['friendly', 'concise', 'teacher', 'professional', 'developer', 'minimal']),
    bytePermission: z.enum(['automatic', 'ask', 'restricted']),
    byteContacts: z.string().max(6000),
    pushShortcut: z.string().max(80),
    shortcut: z.string().min(3).max(80),
    openShortcut: z.string().min(3).max(80),
    pasteShortcut: z.string().min(3).max(80),
    insertion: z.enum(['auto', 'preview', 'copy']),
    restoreClipboard: z.boolean(),
    historyEnabled: z.boolean(),
    retentionDays: z.number().int().min(0).max(3650),
    trayOnClose: z.boolean(),
    autoStart: z.boolean(),
    notifications: z.boolean(),
    maxOutput: z.number().int().min(64).max(8192),
    timeoutSeconds: z.number().int().min(5).max(180),
    monthlyLimit: z.number().min(0).max(10000),
    providerModels: z.record(z.string(), modelId),
    rates: z.record(z.string(), rateSchema),
    modeConfigs: z.object({
      verbatim: modeConfig,
      clean: modeConfig,
      smart: modeConfig,
      developer: modeConfig,
    }),
  })
  .strict();
export type Settings = z.infer<typeof settingsSchema>;
export const defaults: Settings = {
  studio: studioSchema.parse({}),
  rewriteShortcut: '',
  handsFreeShortcut: 'Control+Alt+B',
  backgroundConversation: false,
  centerShortcut: '',
  undoShortcut: '',
  onboarded: false,
  theme: 'system',
  localOnly: true,
  speechProvider: 'local',
  enhancementProvider: 'none',
  mode: 'verbatim',
  localModel: 'small',
  device: 'auto',
  language: 'auto',
  beamSize: 5,
  temperature: 0,
  vad: true,
  microphone: '',
  noiseSuppression: false,
  silenceStop: 0,
  shortcut: 'CommandOrControl+Shift+Space',
  shortcutMode: 'hold',
  soundEffects: true,
  chatShortcut: 'Control+Shift+B',
  actionShortcut: 'Control+Shift+A',
  outlookSend: false,
  whatsappId: '',
  whatsappVersion: 'v23.0',
  byteSpeak: true,
  byteSpeed: 1,
  bytePitch: 0,
  byteRemember: false,
  byteInput: 'auto',
  byteInterrupt: false,
  byteWake: false,
  usageAnalytics: false,
  autoUpdate: false,
  byteOllamaModel: '',
  byteVoice: '',
  byteLanguage: 'auto',
  byteStyle: 'friendly',
  bytePermission: 'ask',
  byteContacts: '',
  pushShortcut: 'Control+Alt+Space',
  openShortcut: 'CommandOrControl+Shift+L',
  pasteShortcut: 'CommandOrControl+Alt+Shift+V',
  insertion: 'auto',
  restoreClipboard: true,
  historyEnabled: true,
  retentionDays: 30,
  trayOnClose: true,
  autoStart: false,
  notifications: true,
  maxOutput: 2048,
  timeoutSeconds: 90,
  monthlyLimit: 0,
  providerModels: {
    'speech.openai': 'gpt-transcribe',
    'speech.groq': 'whisper-large-v3-turbo',
    'speech.deepgram': 'nova-3',
  },
  rates: {},
  modeConfigs: {
    verbatim: { enhance: false, prompt: '', language: 'auto' },
    clean: { enhance: true, prompt: '', language: 'auto' },
    smart: { enhance: true, prompt: '', language: 'auto' },
    developer: { enhance: true, prompt: '', language: 'auto' },
  },
};
export const wordSchema = z
  .object({
    id: z.string().max(100).optional(),
    term: z.string().trim().min(1).max(200),
    preferred: z.string().trim().min(1).max(200),
    category: z.string().min(1).max(200),
    notes: z.string().max(1000).default(''),
  })
  .strict();
export type Word = z.infer<typeof wordSchema>;
export interface Dictation {
  id: string;
  original: string;
  final: string;
  mode: Mode;
  provider: string;
  enhancement: string;
  language: string;
  duration: number;
  words: number;
  created: string;
}
export type State =
  | 'IDLE'
  | 'INITIALIZING'
  | 'RECORDING'
  | 'STOPPING'
  | 'TRANSCRIBING'
  | 'ENHANCING'
  | 'INSERTING'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'FAILED'
  | 'RETRYING';
export type HoldSource = 'shortcut' | 'button' | 'byte';
export const companions = ['Byte', 'Switch', 'Dot'] as const;
export type Companion = (typeof companions)[number];
export type BytePreferences = { visible: boolean; size: number; companion?: Companion };
export interface Snapshot {
  review?: string[];
  assistant?: AssistantMode;
  hold?: HoldSource;
  state: State;
  text: string;
  original: string;
  error: string;
  warning: string;
  duration: number;
  canRetry: boolean;
}
export interface Health {
  ok: boolean;
  python: string;
  database: string;
  model: {
    loading: boolean;
    gpuCount: number;
    gpuFailed: boolean;
    available: string[];
    loaded: string | null;
    device: string;
    download: { state: string; model: string; files: number; total: number; error: string };
  };
}
export interface Usage {
  id: number;
  provider: string;
  operation: string;
  seconds: number;
  input_tokens: number;
  output_tokens: number;
  cost: number | null;
  created: string;
}
export interface InitData {
  shortcutError?: string;
  settings: Settings;
  snapshot: Snapshot;
  history: Dictation[];
  vocabulary: Word[];
  health: Health;
  keys: Record<string, boolean>;
  usage: Usage[];
  version: string;
  diagnostics: { time: string; event: string; state?: string; duration?: number }[];
}
export type AppEvent =
  | { type: 'window.visibility'; visible: boolean }
  | { type: 'studio.open'; text: string; message: string; preview?: string }
  | { type: 'studio.look'; skin: string; accessory: string; motion: boolean }
  | { type: 'live'; text: string }
  | { type: 'assistant.partial'; text: string }
  | { type: 'assistant.reaction'; mood: 'heart' | 'wink' | 'landed' }
  | { type: 'assistant.conversation'; session: number }
  | { type: 'assistant.lock'; locked: boolean }
  | { type: 'assistant.reply'; reply: ByteReply }
  | { type: 'assistant.stop' }
  | { type: 'assistant.speaking'; active: boolean; levels?: number[] }
  | { type: 'byte.caption'; text: string; left: boolean; duration: number; start: number }
  | { type: 'byte.preferences'; value: BytePreferences }
  | { type: 'sound'; state: State }
  | { type: 'byte.state'; state: State; review?: boolean }
  | { type: 'level'; level: number; duration: number }
  | { type: 'history.saved'; entry: Dictation }
  | { type: 'state'; snapshot: Snapshot }
  | { type: 'palette' }
  | { type: 'record:start'; settings: Settings; session: number }
  | { type: 'record:stop' }
  | { type: 'record:cancel' }
  | { type: 'navigate'; page: string };
export interface Bridge {
  request<T = unknown>(action: string, data?: unknown): Promise<T>;
  subscribe(handler: (event: AppEvent) => void): () => void;
}
declare global {
  interface Window {
    gupshup: Bridge;
  }
}

export const operations = {
  'studio.transform': z.object({ text: z.string().trim().min(1).max(30000), style: styleSchema }),
  'studio.accept': z.object({ text: z.string().trim().min(1).max(10000) }),
  'studio.checkpoint': z.object({
    session: z.number().int(),
    audio: z.instanceof(ArrayBuffer).refine((a) => a.byteLength >= 44 && a.byteLength <= 19_200_044),
  }),
  'studio.recover': z.object({
    action: z.enum(['list', 'decode', 'delete']),
    id: z.string().uuid().optional(),
  }),
  'studio.phrase': z.object({
    offset: z.number().int().min(0).max(19200000),
    session: z.number().int(),
    audio: z.instanceof(ArrayBuffer).refine((a) => a.byteLength >= 44 && a.byteLength <= 19200044),
  }),
  'studio.live': z.object({
    seconds: z.number().min(0).max(601),
    session: z.number().int(),
    audio: z.instanceof(ArrayBuffer).refine((a) => a.byteLength <= 500000),
  }),
  'studio.meeting': z.object({
    translate: z.boolean().optional(),
    audio: z.instanceof(ArrayBuffer).refine((a) => a.byteLength <= 1500000),
  }),
  'studio.records': z.object({
    action: z.enum(['list', 'save', 'delete']),
    id: z.string().max(80).optional(),
    title: z.string().trim().max(100).optional(),
    text: z.string().max(200000).optional(),
  }),
  'studio.memory': z.object({
    remove: z.number().int().min(0).optional(),
    value: z.string().trim().min(1).max(300).optional(),
    previous: z.string().max(300).optional(),
  }),
  'studio.vision': z.object({
    task: z.string().max(300),
    images: z
      .array(
        z
          .string()
          .max(3500000)
          .regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/),
      )
      .max(2)
      .default([]),
  }),
  'studio.focus': z.object({ minutes: z.number().int().min(0).max(120) }),
  'studio.export': z.object({ text: z.string().max(300000) }),
  'studio.sample': z.object({
    audio: z.instanceof(ArrayBuffer).refine((a) => a.byteLength >= 3244 && a.byteLength <= 500000),
    model: z.enum(['tiny', 'base', 'small', 'medium']),
    device: z.enum(['auto', 'cpu']),
    language: z.enum(['en', 'hi', 'auto']),
  }),
  'studio.revise': z.object({
    text: z.string().trim().min(1).max(12000),
    request: z.string().trim().min(1).max(600),
  }),
  'studio.hardware': z.object({}),
  init: z.object({}),
  'settings.save': settingsSchema,
  'assistant.ask': z
    .object({ mode: z.enum(['chat', 'actions']), text: z.string().trim().min(1).max(12000) })
    .strict(),
  'assistant.clear': z.object({}),
  'support.contact': contactSchema,
  'support.payment': z.object({
    amount: z.number().int().min(1).max(999999),
    token: z.string().uuid().optional(),
  }),
  'support.status': z.object({ token: z.string().uuid() }),
  'studio.search': z.object({ query: z.string().trim().min(1).max(300) }),
  'studio.read': z.object({ text: z.string().trim().min(1).max(3000) }),
  'assistant.toggleConversation': z.object({}),
  'assistant.endConversation': z.object({ session: z.number().int().optional() }),
  'assistant.listen': z.object({
    conversation: z.boolean().optional(),
    session: z.number().int().optional(),
    interrupt: z.boolean().optional(),
    audio: z.instanceof(ArrayBuffer).refine((b) => b.byteLength <= 420000),
  }),
  'assistant.apps': z.object({}),
  'updates.check': z.object({}),
  'assistant.draft': draftSchema,
  'assistant.token': z.object({ key: z.string().trim().max(4096) }).strict(),
  'assistant.hasToken': z.object({}),
  'assistant.send': draftSchema,
  'assistant.cancel': z.object({}),
  'assistant.stop': z.object({}),
  'assistant.reminders': z.object({}),
  'assistant.remove': z.object({ id: z.string().uuid() }),
  'assistant.voices': z.object({}),
  'assistant.previewVoice': settingsSchema
    .pick({ byteVoice: true, byteSpeed: true, bytePitch: true })
    .extend({ example: z.enum(['welcome', 'encouragement', 'support']).default('welcome') })
    .strict(),
  'assistant.press': z.object({ mode: z.enum(['chat', 'actions']) }).strict(),
  'shortcut.capture': z.object({ active: z.boolean() }).strict(),
  'record.toggle': z.object({}),
  'byte.get': z.object({}),
  'byte.set': z
    .object({
      visible: z.boolean(),
      size: z.union([z.literal(96), z.literal(128), z.literal(176)]),
      companion: z.enum(companions).optional(),
    })
    .strict(),
  'byte.move': z
    .object({ dx: z.number().int().min(-20000).max(20000), dy: z.number().int().min(-20000).max(20000) })
    .strict(),
  'byte.menu': z.object({}),
  'byte.ready': z.object({}),
  'record.press': z.object({}),
  'record.release': z.object({ session: z.number().int().positive() }),
  'overlay.dismiss': z.object({}),
  'record.started': z.object({ session: z.number() }),
  'record.error': z.object({ message: z.string().max(300), session: z.number() }),
  'record.endCapture': z.object({ session: z.number().int(), disconnected: z.boolean() }),
  'record.cancel': z.object({}),
  'record.retry': z.object({}),
  'record.discard': z.object({}),
  'record.level': z.object({
    session: z.number().int(),
    level: z.number().min(0).max(1),
    duration: z.number().min(0).max(601),
  }),
  'dictation.process': z.object({
    audio: z.instanceof(ArrayBuffer).refine((b) => b.byteLength <= 24_000_000),
    duration: z.number().min(0).max(601),
    session: z.number(),
  }),
  'history.list': z.object({}),
  'history.revisions': z.object({ id: z.string().max(100) }),
  'history.edit': z.object({ id: z.string().max(100), text: z.string().max(100000) }),
  'history.delete': z.object({ id: z.string().max(100).optional() }),
  'vocabulary.list': z.object({}),
  'vocabulary.save': wordSchema,
  'vocabulary.delete': z.object({ id: z.string().max(100) }),
  'vocabulary.import': z.object({ words: z.array(wordSchema).max(5000) }),
  'vocabulary.export': z.object({}),
  'clipboard.copy': z.object({ text: z.string().max(100000) }),
  'text.insert': z.object({ text: z.string().max(100000) }),
  'provider.key': z.object({ provider: z.enum(providerIds), key: z.string().max(4096) }),
  'provider.test': z.object({ provider: z.enum(providerIds) }),
  'model.download': z.object({ name: z.enum(['tiny', 'base', 'small', 'medium']) }),
  'model.remove': z.object({ name: z.enum(['tiny', 'base', 'small', 'medium']) }),
  'model.unload': z.object({}),
  health: z.object({}),
  'service.restart': z.object({}),
  'data.export': z.object({}),
  'usage.list': z.object({}),
  'window.open': z.object({}),
  'window.hide': z.object({}),
  'app.quit': z.object({}),
} as const;
