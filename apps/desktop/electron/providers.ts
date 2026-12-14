import type { ProviderId, Settings } from '../../../packages/shared/contracts';
import { systemPrompt } from '../../../packages/shared/logic';

export interface SpeechResult {
  text: string;
  language: string;
  warning?: string;
}
export interface EnhancementResult {
  text: string;
  inputTokens: number;
  outputTokens: number;
}
export interface SpeechProvider {
  transcribe(audio: Buffer, settings: Settings, key: string, signal: AbortSignal): Promise<SpeechResult>;
}
export interface EnhancementProvider {
  enhance(
    text: string,
    settings: Settings,
    key: string,
    signal: AbortSignal,
    assistantPrompt?: string,
    history?: string[],
    partial?: (text: string) => void,
  ): Promise<EnhancementResult>;
}
const bases = {
  openai: 'https://api.openai.com/v1',
  groq: 'https://api.groq.com/openai/v1',
  xai: 'https://api.x.ai/v1',
  deepseek: 'https://api.deepseek.com',
};

interface ProviderReply {
  text?: string;
  language?: string;
  results?: { channels?: { alternatives?: { transcript: string }[]; detected_language?: string }[] };
  remote_host?: string;
  remote_model?: string;
  model_info?: Record<string, unknown>;
  message?: { content?: string };
  prompt_eval_count?: number;
  eval_count?: number;
  content?: { type: string; text: string }[];
  usage?: Partial<Record<'input_tokens' | 'output_tokens' | 'prompt_tokens' | 'completion_tokens', number>>;
  candidates?: { content?: { parts?: { text?: string }[] } }[];
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
  choices?: { message?: { content?: string } }[];
  data?: { id: string }[];
  models?: { name: string }[];
}

export async function readOllamaStream(
  response: Response,
  partial: (text: string) => void,
): Promise<ProviderReply> {
  if (!response.body) throw Error('Ollama returned no response.');
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let pending = '',
    answer = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      pending += (value || '') + (done ? '\n' : '');
      if (pending.length > 1000000) throw Error('Ollama reply was too large.');
      const lines = pending.split('\n');
      pending = lines.pop() || '';
      for (const line of lines) {
        if (!line.trim()) continue;
        const row = JSON.parse(line);
        if (row.error) throw Error('Ollama generation failed.');
        if (typeof row.message?.content === 'string' && row.message.content) {
          answer += row.message.content;
          if (answer.length > 100000) throw Error('Ollama reply was too large.');
          partial(answer);
        }
        if (row.done) return { ...row, message: { content: answer } };
      }
      if (done) throw Error('Ollama stopped before finishing its answer.');
    }
  } finally {
    await reader.cancel().catch(() => undefined);
  }
}
async function request(
  url: string,
  init: RequestInit,
  signal: AbortSignal,
  timeout: number,
  partial?: (text: string) => void,
): Promise<ProviderReply> {
  for (let attempt = 0; attempt < 3; attempt++) {
    signal.throwIfAborted();
    const response = await fetch(url, {
      ...init,
      redirect: 'error',
      signal: AbortSignal.any([signal, AbortSignal.timeout(timeout * 1000)]),
    });
    if ((response.status === 429 || response.status === 503) && attempt < 2) {
      await new Promise<void>((resolve, reject) => {
        const abort = () => {
          clearTimeout(timer);
          reject(new Error('Cancelled'));
        };
        const timer = setTimeout(
          () => {
            signal.removeEventListener('abort', abort);
            resolve();
          },
          400 * 2 ** attempt,
        );
        signal.addEventListener('abort', abort, { once: true });
      });
      continue;
    }
    if (!response.ok)
      throw new Error(
        `Provider returned HTTP ${response.status}. Check credentials, model and account limits.`,
      );
    return partial ? readOllamaStream(response, partial) : response.json();
  }
  throw new Error('Provider is temporarily unavailable.');
}

class OpenAICompatibleSpeech implements SpeechProvider {
  constructor(private id: 'openai' | 'groq') {}
  async transcribe(
    audio: Buffer,
    settings: Settings,
    key: string,
    signal: AbortSignal,
  ): Promise<SpeechResult> {
    const form = new FormData();
    form.append('file', new Blob([new Uint8Array(audio)], { type: 'audio/wav' }), 'dictation.wav');
    form.append('model', selectedModel(settings, 'speech', this.id));
    if (settings.language !== 'auto') form.append('language', settings.language);
    const result = await request(
      `${bases[this.id]}/audio/transcriptions`,
      { method: 'POST', headers: { Authorization: `Bearer ${key}` }, body: form },
      signal,
      settings.timeoutSeconds,
    );
    if (typeof result.text !== 'string') throw new Error('Provider returned no transcript.');
    return { text: result.text, language: result.language ?? settings.language };
  }
}
class DeepgramSpeech implements SpeechProvider {
  async transcribe(
    audio: Buffer,
    settings: Settings,
    key: string,
    signal: AbortSignal,
  ): Promise<SpeechResult> {
    const params = new URLSearchParams({
      model: selectedModel(settings, 'speech', 'deepgram'),
      punctuate: 'true',
    });
    if (settings.language === 'auto') params.set('detect_language', 'true');
    else params.set('language', settings.language);
    const result = await request(
      `https://api.deepgram.com/v1/listen?${params}`,
      {
        method: 'POST',
        headers: { Authorization: `Token ${key}`, 'Content-Type': 'audio/wav' },
        body: new Uint8Array(audio),
      },
      signal,
      settings.timeoutSeconds,
    );
    const channel = result.results?.channels?.[0];
    if (typeof channel?.alternatives?.[0]?.transcript !== 'string')
      throw new Error('Provider returned no transcript.');
    return {
      text: channel.alternatives[0].transcript,
      language: channel.detected_language ?? settings.language,
    };
  }
}
export const speechAdapters: Record<string, SpeechProvider> = {
  openai: new OpenAICompatibleSpeech('openai'),
  groq: new OpenAICompatibleSpeech('groq'),
  deepgram: new DeepgramSpeech(),
};
export function selectedModel(settings: Settings, kind: string, provider: string): string {
  const value = settings.providerModels[`${kind}.${provider}`];
  if (!value) throw new Error(`Select a ${provider} model in Providers.`);
  return value;
}

class TextAdapter implements EnhancementProvider {
  constructor(private id: ProviderId) {}
  async enhance(
    text: string,
    settings: Settings,
    key: string,
    signal: AbortSignal,
    assistantPrompt?: string,
    history?: string[],
    partial?: (text: string) => void,
  ): Promise<EnhancementResult> {
    const model = selectedModel(settings, 'enhancement', this.id);
    const prompt = assistantPrompt ?? systemPrompt(settings.mode, settings.modeConfigs[settings.mode].prompt);
    const messages = [
      { role: 'system', content: prompt },
      { role: 'user', content: text },
    ];
    let url: string;
    let headers: Record<string, string> = { 'Content-Type': 'application/json' };
    let body: unknown;
    if (this.id === 'ollama') {
      if (/cloud/i.test(model)) throw new Error('Choose a downloaded local Ollama model.');
      const info = await request(
        'http://127.0.0.1:11434/api/show',
        {
          method: 'POST',
          headers,
          body: JSON.stringify({ model }),
        },
        signal,
        settings.timeoutSeconds,
      );
      if (info.remote_model || info.remote_host || !info.model_info?.['general.architecture']) {
        throw new Error('Ollama did not confirm a local model. Select a downloaded model.');
      }
      url = 'http://127.0.0.1:11434/api/chat';
      if (history) {
        messages.splice(
          1,
          0,
          ...history.map((content, i) => ({ role: i % 2 ? 'assistant' : 'user', content })),
        );
      }
      body = {
        model,
        messages,
        stream: !!partial,
        options: history
          ? {
              num_predict: Math.min(settings.maxOutput, settings.byteSpeak ? 192 : 768),
              temperature: 0.5,
              repeat_penalty: 1.08,
            }
          : { num_predict: settings.maxOutput, temperature: 0 },
      };
    } else if (this.id === 'anthropic') {
      url = 'https://api.anthropic.com/v1/messages';
      headers = { ...headers, 'x-api-key': key, 'anthropic-version': '2023-06-01' };
      body = { model, system: prompt, messages: [messages[1]], max_tokens: settings.maxOutput };
    } else if (this.id === 'gemini') {
      url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
      headers['x-goog-api-key'] = key;
      body = {
        systemInstruction: { parts: [{ text: prompt }] },
        contents: [{ role: 'user', parts: [{ text }] }],
        generationConfig: { maxOutputTokens: settings.maxOutput },
      };
    } else {
      const base = bases[this.id as keyof typeof bases];
      if (!base) throw new Error('Unsupported enhancement provider');
      url = `${base}/chat/completions`;
      headers.Authorization = `Bearer ${key}`;
      body = {
        model,
        messages,
        ...(this.id === 'openai'
          ? { max_completion_tokens: settings.maxOutput }
          : { max_tokens: settings.maxOutput }),
      };
    }
    const result = await request(
      url,
      { method: 'POST', headers, body: JSON.stringify(body) },
      signal,
      settings.timeoutSeconds,
      this.id === 'ollama' ? partial : undefined,
    );
    let output: unknown;
    let inputTokens: number;
    let outputTokens: number;
    if (this.id === 'ollama') {
      output = result.message?.content;
      inputTokens = result.prompt_eval_count ?? 0;
      outputTokens = result.eval_count ?? 0;
    } else if (this.id === 'anthropic') {
      output = result.content
        ?.filter((c: { type: string }) => c.type === 'text')
        .map((c: { text: string }) => c.text)
        .join('');
      inputTokens = result.usage?.input_tokens ?? 0;
      outputTokens = result.usage?.output_tokens ?? 0;
    } else if (this.id === 'gemini') {
      output = result.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('');
      inputTokens = result.usageMetadata?.promptTokenCount ?? 0;
      outputTokens = result.usageMetadata?.candidatesTokenCount ?? 0;
    } else {
      output = result.choices?.[0]?.message?.content;
      inputTokens = result.usage?.prompt_tokens ?? 0;
      outputTokens = result.usage?.completion_tokens ?? 0;
    }
    if (typeof output !== 'string' || !output.trim() || output.length > 100000)
      throw new Error('Provider returned empty or oversized text.');
    return { text: output.trim(), inputTokens, outputTokens };
  }
}
export const enhancementAdapters: Record<string, EnhancementProvider> = Object.fromEntries(
  ['openai', 'anthropic', 'gemini', 'xai', 'deepseek', 'ollama'].map((id) => [
    id,
    new TextAdapter(id as ProviderId),
  ]),
);

export async function testProvider(id: ProviderId, key: string): Promise<string[]> {
  let url: string;
  let headers: Record<string, string> = {};
  if (id === 'ollama') url = 'http://127.0.0.1:11434/api/tags';
  else if (id === 'anthropic') {
    url = 'https://api.anthropic.com/v1/models';
    headers = { 'x-api-key': key, 'anthropic-version': '2023-06-01' };
  } else if (id === 'gemini') {
    url = 'https://generativelanguage.googleapis.com/v1beta/models';
    headers = { 'x-goog-api-key': key };
  } else if (id === 'deepgram') {
    url = 'https://api.deepgram.com/v1/projects';
    headers.Authorization = `Token ${key}`;
  } else {
    url = `${bases[id as keyof typeof bases]}/models`;
    headers.Authorization = `Bearer ${key}`;
  }
  const data = await request(url, { headers }, new AbortController().signal, 15);
  return (data.data ?? data.models ?? [])
    .map((m: { id?: string; name?: string }) => m.id ?? m.name?.replace(/^models\//, ''))
    .filter(Boolean) as string[];
}
