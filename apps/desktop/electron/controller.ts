import { clipboard } from 'electron';
import {
  defaults,
  settingsSchema,
  type AppEvent,
  type AssistantMode,
  type Dictation,
  type Settings,
  type HoldSource,
  type Snapshot,
  type Word,
  type Usage,
  type State,
} from '../../../packages/shared/contracts';
import {
  localEdit,
  DictationMachine,
  estimateCost,
  preservesProtectedText,
} from '../../../packages/shared/logic';
import { LocalService } from './service';
import { Vault } from './vault';
import { enhancementAdapters, speechAdapters } from './providers';

// A recognizer can loop on the same sentence. Flag an implausible rate or a
// repeated eight-word sequence without deleting intentional verbatim repetitions.
function needsReview(text: string, duration: number): boolean {
  const words = text.toLowerCase().trim().split(/\s+/);
  if (words.length > Math.max(25, 6 * duration)) return true;
  const counts = new Map<string, number>();
  for (let i = 0; i + 8 <= words.length; i++) {
    const phrase = words.slice(i, i + 8).join(' ');
    const n = (counts.get(phrase) ?? 0) + 1;
    if (n >= 3) return true;
    counts.set(phrase, n);
  }
  return false;
}

export class Controller {
  settings: Settings = structuredClone(defaults);
  snapshot: Snapshot = {
    state: 'IDLE',
    text: '',
    original: '',
    error: '',
    warning: '',
    duration: 0,
    canRetry: false,
  };
  machine = new DictationMachine();
  session = 0;
  private abort = new AbortController();
  private target: { handle: number; pid: number; terminal?: boolean } = { handle: 0, pid: 0 };
  private audio?: Buffer;
  private operationSettings?: Settings;
  private inserting = false;
  constructor(
    readonly service: LocalService,
    readonly vault: Vault,
    private emit: (event: AppEvent) => void,
    private assistant?: (
      mode: AssistantMode,
      text: string,
      signal: AbortSignal,
      pid: number,
    ) => Promise<void>,
  ) {}
  async initialize() {
    const saved = await this.service.call<Record<string, unknown>>('settings.get');
    // Preserve custom toggle bindings, which may use keys unsupported by hold mode.
    const legacyCustom = saved.shortcut && saved.shortcut !== defaults.shortcut && !saved.shortcutMode;
    this.settings = settingsSchema.parse({
      ...defaults,
      ...saved,
      ...(legacyCustom ? { shortcutMode: 'toggle' } : {}),
    });
  }
  private state(next: State, fields: Partial<Snapshot> = {}) {
    this.machine.move(next);
    this.snapshot = { ...this.snapshot, ...fields, state: next };
    if (next !== 'INITIALIZING' && next !== 'RECORDING') delete this.snapshot.hold;
    this.emit({ type: 'state', snapshot: this.snapshot });
  }
  press(source: HoldSource, assistant?: AssistantMode) {
    if (this.machine.active) return;
    void this.toggle(source, assistant);
    return this.session;
  }
  release(source: HoldSource, session: number) {
    if (session !== this.session || this.snapshot.hold !== source) return;
    if (this.machine.state === 'INITIALIZING') this.cancel();
    else if (this.machine.state === 'RECORDING') void this.toggle();
  }
  async toggle(hold?: HoldSource, assistant?: AssistantMode) {
    if (this.machine.state === 'RECORDING') {
      this.state('STOPPING');
      this.emit({ type: 'record:stop' });
      return;
    }
    if (this.machine.active) return;
    this.session++;
    this.abort = new AbortController();
    this.audio = undefined;
    this.operationSettings = structuredClone(this.settings);
    const current = this.session;
    this.state('INITIALIZING', {
      hold,
      assistant,
      text: '',
      original: '',
      error: '',
      warning: '',
      duration: 0,
      canRetry: false,
    });
    try {
      const target = await this.service.call<{ handle: number; pid: number }>('native.capture');
      if (current === this.session) {
        this.target = target.pid === process.pid ? { handle: 0, pid: 0 } : target;
        this.emit({
          type: 'record:start',
          settings: hold ? { ...this.settings, silenceStop: 0 } : this.settings,
          session: current,
        });
      }
    } catch (error) {
      if (current === this.session) this.fail(error);
    }
  }
  started(session: number) {
    if (session === this.session && this.machine.state === 'INITIALIZING') this.state('RECORDING');
  }
  fail(error: unknown) {
    if (!this.machine.active) return;
    this.state('FAILED', {
      error: error instanceof Error ? error.message : 'Dictation failed.',
      canRetry: Boolean(this.audio),
    });
  }
  cancel() {
    this.session++;
    this.abort.abort();
    this.audio = undefined;
    this.emit({ type: 'record:cancel' });
    if (this.machine.active)
      this.state('CANCELLED', {
        canRetry: false,
        error: '',
        warning: '',
        text: '',
        original: '',
        duration: 0,
      });
  }
  discard() {
    this.audio = undefined;
    if (this.machine.active) this.cancel();
    else {
      if (this.machine.state === 'IDLE') {
        this.snapshot.warning = '';
        this.emit({ type: 'state', snapshot: this.snapshot });
        return;
      }
      this.state('IDLE', {
        assistant: undefined,
        text: '',
        original: '',
        error: '',
        warning: '',
        canRetry: false,
        duration: 0,
      });
    }
  }
  async retry() {
    if (!this.audio || this.machine.state !== 'FAILED')
      throw new Error('No failed audio available to retry.');
    this.session++;
    this.abort = new AbortController();
    this.state('RETRYING', { error: '', canRetry: false });
    await this.process(this.audio, this.snapshot.duration, this.session);
  }
  private cloudAllowed(provider: string) {
    if (this.settings.localOnly && !['local', 'none', 'ollama'].includes(provider))
      throw new Error('Local-only mode blocks cloud requests. Disable it explicitly in Privacy settings.');
  }
  private async budget(
    provider: string,
    kind: 'speech' | 'enhancement',
    seconds: number,
    input: number,
    output: number,
    settings: Settings,
  ) {
    this.cloudAllowed(provider);
    if (!settings.monthlyLimit || ['local', 'none', 'ollama'].includes(provider)) return;
    const cost = estimateCost(settings, provider, kind, seconds, input, output);
    if (cost === null || !cost)
      throw new Error('Configure positive provider rates before using a monthly spending limit.');
    const month = new Date().toISOString().slice(0, 7);
    const rows = await this.service.call<Usage[]>('usage.list');
    const spent = rows
      .filter((row) => row.created.startsWith(month))
      .reduce((sum, row) => sum + (row.cost ?? 0), 0);
    if (spent + cost > settings.monthlyLimit)
      throw new Error('This request would exceed your estimated monthly cloud limit.');
    if (spent + cost > settings.monthlyLimit * 0.8)
      this.snapshot.warning = 'Approaching your estimated monthly cloud limit.';
  }
  private async usage(
    provider: string,
    operation: 'speech' | 'enhancement',
    settings: Settings,
    seconds = 0,
    inputTokens = 0,
    outputTokens = 0,
  ) {
    await this.service.call('usage.add', {
      provider,
      operation,
      seconds,
      inputTokens,
      outputTokens,
      cost: estimateCost(settings, provider, operation, seconds, inputTokens, outputTokens),
    });
  }
  async process(audio: Buffer, duration: number, session: number) {
    if (session !== this.session || !['STOPPING', 'RETRYING'].includes(this.machine.state)) return;
    this.audio = audio;
    const settings = structuredClone(this.operationSettings ?? this.settings);
    if (this.machine.state === 'RETRYING') {
      // Allow local device/model repairs, but never reroute retained audio to a new cloud provider.
      settings.localModel = this.settings.localModel;
      settings.device = this.settings.device;
      settings.rates = this.settings.rates;
      settings.monthlyLimit = this.settings.monthlyLimit;
      settings.providerModels = this.settings.providerModels;
      settings.insertion = 'preview';
    }
    const modeLanguage = settings.modeConfigs[settings.mode].language;
    if (this.snapshot.assistant) settings.language = 'auto';
    else if (modeLanguage !== 'auto') settings.language = modeLanguage;
    const signal = this.abort.signal;
    const alive = () => {
      if (session !== this.session || signal.aborted) throw new Error('Cancelled');
    };
    this.state('TRANSCRIBING', { duration });
    try {
      await this.budget(settings.speechProvider, 'speech', duration, 0, 0, settings);
      alive();
      const result =
        settings.speechProvider === 'local'
          ? await this.service.call<{ text: string; language: string; warning?: string }>(
              'transcribe',
              { audio: audio.toString('base64'), options: settings },
              signal,
            )
          : await speechAdapters[settings.speechProvider].transcribe(
              audio,
              settings,
              await this.vault.get(settings.speechProvider),
              signal,
            );
      alive();
      if (!result.text.trim()) throw new Error('No speech detected. Try speaking closer to the microphone.');
      if (this.snapshot.assistant) {
        await this.usage(settings.speechProvider, 'speech', settings, duration);
        alive();
        if (!this.assistant || needsReview(result.text, duration))
          throw Error('Please repeat your request more clearly.');
        this.state('ENHANCING');
        await this.assistant(this.snapshot.assistant, result.text.trim(), signal, this.target.pid);
        alive();
        this.audio = undefined;
        this.state('COMPLETED', { canRetry: false });
        return;
      }
      this.snapshot.original = result.text;
      this.snapshot.text = result.text;
      this.snapshot.warning = result.warning ?? this.snapshot.warning;
      await this.usage(settings.speechProvider, 'speech', settings, duration);
      alive();
      const words = await this.service.call<Word[]>('vocabulary.list');
      alive();
      const review = needsReview(result.text, duration);
      let final = review ? result.text : localEdit(result.text, settings.mode, words);
      let enhancedBy = 'none';
      if (!review && settings.modeConfigs[settings.mode].enhance && settings.enhancementProvider !== 'none') {
        this.state('ENHANCING');
        try {
          const provider = settings.enhancementProvider;
          await this.budget(provider, 'enhancement', 0, final.length + 1200, settings.maxOutput, settings);
          alive();
          const enhanced = await enhancementAdapters[provider].enhance(
            final,
            settings,
            provider === 'ollama' ? '' : await this.vault.get(provider),
            signal,
          );
          alive();
          await this.usage(provider, 'enhancement', settings, 0, enhanced.inputTokens, enhanced.outputTokens);
          alive();
          if (!preservesProtectedText(final, enhanced.text))
            throw new Error('Enhancement changed protected numbers or identifiers.');
          final = enhanced.text;
          enhancedBy = provider;
        } catch (error) {
          alive();
          final = result.text;
          this.snapshot.warning = `Original transcript preserved. ${error instanceof Error ? error.message : 'Enhancement failed.'}`;
        }
      }
      alive();
      if (review || needsReview(final, duration)) {
        settings.insertion = 'preview';
        this.snapshot.warning =
          'The transcript looks unusually long or repetitive. Review it before inserting.';
      }
      this.snapshot.text = final;
      if (this.settings.historyEnabled) {
        await this.service.call<Dictation>('history.add', {
          original: result.text,
          final,
          mode: settings.mode,
          provider: settings.speechProvider,
          enhancement: enhancedBy,
          language: result.language,
          duration,
        });
      }
      alive();
      try {
        if (settings.insertion === 'auto') {
          this.state('INSERTING');
          const message = await this.insert(final);
          if (message) this.snapshot.warning = message;
        } else if (settings.insertion === 'copy') await clipboard.writeText(final);
      } catch {
        this.snapshot.warning =
          'Text is ready, but insertion or clipboard access failed. Copy it manually from the preview.';
      }
      alive();
      this.audio = undefined;
      this.state('COMPLETED', { canRetry: false });
    } catch (error) {
      if (session === this.session && !signal.aborted) this.fail(error);
    }
  }
  async answer(
    text: string,
    prompt: string,
    signal: AbortSignal,
    history?: string[],
    partial?: (text: string) => void,
  ) {
    const settings = structuredClone(this.settings);
    if (settings.byteOllamaModel) {
      settings.enhancementProvider = 'ollama';
      settings.providerModels['enhancement.ollama'] = settings.byteOllamaModel;
    }
    const provider = settings.enhancementProvider;
    if (provider === 'none')
      throw Error(
        'Choose an enhancement provider and model in Providers. For local chat, choose Ollama with a downloaded model.',
      );
    await this.budget(provider, 'enhancement', 0, text.length + prompt.length, settings.maxOutput, settings);
    const result = await enhancementAdapters[provider].enhance(
      text,
      settings,
      provider === 'ollama' ? '' : await this.vault.get(provider),
      signal,
      prompt,
      history,
      partial,
    );
    signal.throwIfAborted();
    await this.usage(provider, 'enhancement', settings, 0, result.inputTokens, result.outputTokens);
    return result.text;
  }
  async pasteLast(): Promise<string> {
    if (this.machine.active) return 'Finish recording before pasting.';
    const current = await this.service.call<{ handle: number; pid: number }>('native.capture');
    if (current.pid === process.pid) return 'Focus the destination application first.';
    return this.insert(this.snapshot.text, current);
  }
  async insert(text: string, destination = this.target): Promise<string> {
    if (this.inserting) throw new Error('An insertion is already in progress.');
    if (!text) return 'No transcript to insert.';
    if (!destination.handle)
      return 'No external destination captured. Copy the text and paste it into your app.';
    if (destination.terminal || /[\r\n]/.test(text) || text.includes('\u001b'))
      return 'Review terminal or multiline text before pasting. Use Copy, then paste manually in the destination.';
    this.inserting = true;
    try {
      const initialSequence = await this.service.call<number>('native.clipboard-sequence');
      const formats = (await clipboard.read()).flatMap((item) => [...item.types]);
      if (
        this.settings.restoreClipboard &&
        formats.some((f) => !['text/plain', 'text', 'Text', 'CF_UNICODETEXT', 'CF_TEXT'].includes(f))
      ) {
        if (text.length > 2000)
          return 'Use Copy to paste this long result manually. Your rich clipboard content has been preserved.';
        const sequence = await this.service.call<number>('native.clipboard-sequence');
        const sent = await this.service.call<{ inserted: boolean }>('native.paste', {
          ...destination,
          sequence,
          text,
        });
        return sent.inserted ? '' : 'Direct input failed. Review the destination before copying manually.';
      }
      const previous = await clipboard.readText();
      if ((await this.service.call<number>('native.clipboard-sequence')) !== initialSequence)
        return 'Clipboard changed. Copy the transcript when ready.';
      await clipboard.writeText(text);
      const sequence = await this.service.call<number>('native.clipboard-sequence');
      if ((await clipboard.readText()).replaceAll('\r\n', '\n') !== text.replaceAll('\r\n', '\n'))
        return 'Clipboard changed. Review the transcript before pasting.';
      const pasted = await this.service.call<{ inserted: boolean }>('native.paste', {
        ...destination,
        sequence,
      });
      if (!pasted.inserted)
        return 'The destination could not receive input. Your transcript is on the clipboard; paste it manually.';
      await new Promise((resolve) => setTimeout(resolve, 700));
      if (
        this.settings.restoreClipboard &&
        (await this.service.call<number>('native.clipboard-sequence')) === sequence &&
        (await clipboard.readText()).replaceAll('\r\n', '\n') === text.replaceAll('\r\n', '\n')
      ) {
        if (formats.length) await clipboard.writeText(previous);
        else clipboard.clear();
      }
      return '';
    } finally {
      this.inserting = false;
    }
  }
}
