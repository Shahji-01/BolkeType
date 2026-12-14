# Provider implementation references

Official API references inspected on 2026-12-14. Endpoints are fixed in the main process. Account availability and model authorization must be checked with the user's own credentials. No paid provider requests were made during automated tests.

| Provider | Operation | API reference |
|---|---|---|
| OpenAI | Multipart audio transcription; Bearer | [File transcription](https://developers.openai.com/api/docs/guides/speech-to-text) |
| Groq | Multipart audio transcription; Bearer | [Speech to text](https://console.groq.com/docs/speech-to-text) |
| Deepgram | Raw WAV `/v1/listen`; Token | [Pre-recorded audio](https://developers.deepgram.com/reference/speech-to-text/listen-pre-recorded) |
| OpenAI | Chat completions; Bearer | [Chat completions](https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create) |
| Anthropic | Messages; x-api-key, anthropic-version | [Messages](https://platform.claude.com/docs/en/api/messages) |
| Gemini | generateContent; x-goog-api-key | [Generating content](https://aistudio.google.com/api-reference/generate-content) |
| xAI | Chat completions; Bearer | [REST API](https://api.x.ai/docs/) |
| DeepSeek | OpenAI-compatible chat; Bearer | [API introduction](https://api-docs.deepseek.com/) |
| Ollama | Loopback `/api/chat`, no cloud endpoint | [Chat API](https://docs.ollama.com/api/chat) |

Speech defaults are `gpt-transcribe`, `whisper-large-v3-turbo` and `nova-3`; they remain editable. Text model fields start empty to require a model actually available to the user's account. Connection tests list models where available; Deepgram checks project access. Connection success does not prove a selected model accepts a particular request.

Verbatim enhancement is opt-in. Other modes honor the mode's enhancement toggle and the selected provider; with provider None, Clean removes common fillers locally, Smart adds paragraph breaks at common transitions and Developer applies vocabulary. For Ollama, the app queries local model metadata before sending text and rejects remote aliases. If an enhancement fails or changes protected numeric/identifier tokens, the raw transcript is returned with a warning. These checks reduce accidental alterations; they cannot prove semantic equivalence.

## Configure an optional provider

1. For cloud use, disable local-only mode in **Settings → Privacy**. Cloud speech sends audio. Cloud enhancement sends transcript text and instructions. For local Ollama, keep local-only mode enabled and start the local Ollama server with a downloaded model.
2. In **Providers → Credentials & connection**, select the service. For a cloud service, enter its API key there and choose **Save key**. Never put real keys in the repository.
3. Choose **Test connection & list models**. Select speech and enhancement providers independently, enter compatible model IDs and choose **Save provider choices**. Enable enhancement for the intended mode.
4. Try a short non-sensitive recording and review the result and usage. Use **Remove key** to clear a saved credential. Switch back to local speech and disable cloud enhancement before re-enabling local-only mode.

## Pricing and limits

Check the applicable account tier and model on [OpenAI](https://developers.openai.com/api/docs/pricing), [Groq](https://console.groq.com/docs/speech-to-text), [Deepgram](https://deepgram.com/pricing), [Anthropic](https://platform.claude.com/docs/en/about-claude/pricing), [Google](https://ai.google.dev/gemini-api/docs/pricing), [xAI](https://docs.x.ai/developers/models) or [DeepSeek](https://api-docs.deepseek.com/quick_start/pricing). Match units when entering rates. Local cost estimates can miss minimum charges, retries, cache discounts and provider-specific billing units. Use account-side spending controls for a hard limit.
