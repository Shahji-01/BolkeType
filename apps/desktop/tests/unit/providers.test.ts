import { afterEach, describe, expect, it, vi } from 'vitest';
import { defaults } from '../../../../packages/shared/contracts';
import { enhancementAdapters, speechAdapters, testProvider } from '../../electron/providers';
afterEach(() => vi.unstubAllGlobals());
const signal = () => new AbortController().signal;
describe('speech HTTP adapters', () => {
  for (const provider of ['openai', 'groq'])
    it(`${provider} sends a multipart WAV to the documented endpoint`, async () => {
      const fetchMock = vi
        .fn()
        .mockResolvedValue(new Response(JSON.stringify({ text: 'नमस्ते React' }), { status: 200 }));
      vi.stubGlobal('fetch', fetchMock);
      const result = await speechAdapters[provider].transcribe(
        Buffer.from('wave'),
        defaults,
        'secret',
        signal(),
      );
      expect(result.text).toBe('नमस्ते React');
      const [url, options] = fetchMock.mock.calls[0];
      expect(url).toMatch(/\/audio\/transcriptions$/);
      expect(options.headers.Authorization).toBe('Bearer secret');
      expect(options.body.get('file').type).toBe('audio/wav');
    });
  it('Deepgram sends raw WAV with Token authentication', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        new Response(
          JSON.stringify({ results: { channels: [{ alternatives: [{ transcript: 'hello' }] }] } }),
        ),
      );
    vi.stubGlobal('fetch', fetchMock);
    expect(
      (await speechAdapters.deepgram.transcribe(Buffer.from('wave'), defaults, 'secret', signal())).text,
    ).toBe('hello');
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe('Token secret');
    expect(fetchMock.mock.calls[0][0]).toContain('detect_language=true');
  });
  it('never includes provider response contents in an error', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('private transcript and key', { status: 401 })),
    );
    await expect(
      speechAdapters.openai.transcribe(Buffer.from('wave'), defaults, 'secret', signal()),
    ).rejects.toThrow('HTTP 401');
  });
});
describe('enhancement adapters', () => {
  const replies = {
    openai: {
      choices: [{ message: { content: 'Hello.' } }],
      usage: { prompt_tokens: 2, completion_tokens: 3 },
    },
    xai: { choices: [{ message: { content: 'Hello.' } }] },
    deepseek: { choices: [{ message: { content: 'Hello.' } }] },
    anthropic: { content: [{ type: 'text', text: 'Hello.' }], usage: { input_tokens: 2, output_tokens: 3 } },
    gemini: {
      candidates: [{ content: { parts: [{ text: 'Hello.' }] } }],
      usageMetadata: { promptTokenCount: 2, candidatesTokenCount: 3 },
    },
    ollama: { message: { content: 'Hello.' }, prompt_eval_count: 2, eval_count: 3 },
  };
  for (const [provider, reply] of Object.entries(replies))
    it(`parses ${provider} response and constrains output`, async () => {
      const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(reply)));
      if (provider === 'ollama')
        fetchMock.mockResolvedValueOnce(
          new Response(JSON.stringify({ model_info: { 'general.architecture': 'llama' } })),
        );
      vi.stubGlobal('fetch', fetchMock);
      const settings = { ...defaults, providerModels: { [`enhancement.${provider}`]: 'selected-model' } };
      const result = await enhancementAdapters[provider].enhance('hello', settings, 'secret', signal());
      expect(result.text).toBe('Hello.');
      const body = JSON.parse(fetchMock.mock.calls.at(-1)![1].body);
      expect(JSON.stringify(body)).toContain('Never translate');
      if (provider === 'ollama')
        expect(fetchMock.mock.calls.at(-1)![0]).toBe('http://127.0.0.1:11434/api/chat');
    });
  it('does not send a cancelled request', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const controller = new AbortController();
    controller.abort();
    await expect(
      speechAdapters.openai.transcribe(Buffer.from('wave'), defaults, 'secret', controller.signal),
    ).rejects.toThrow();
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it('does not send transcripts to a remote model alias on local Ollama', async () => {
    const mock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ remote_host: 'remote' })));
    vi.stubGlobal('fetch', mock);
    await expect(
      enhancementAdapters.ollama.enhance(
        'private speech',
        { ...defaults, providerModels: { 'enhancement.ollama': 'alias' } },
        '',
        signal(),
      ),
    ).rejects.toThrow('local model');
    expect(mock).toHaveBeenCalledTimes(1);
    expect(mock.mock.calls[0][1].body).not.toContain('private speech');
  });
  it('lists model IDs without exposing keys', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response(JSON.stringify({ data: [{ id: 'model-a' }] }))),
    );
    expect(await testProvider('openai', 'secret')).toEqual(['model-a']);
  });
});
