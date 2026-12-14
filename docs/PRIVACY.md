# Privacy

Defaults: local Whisper Small, no enhancement, no account, no telemetry, local history, no saved audio. Downloading a model contacts Hugging Face only when requested. Local-only mode rejects cloud requests; it still permits user-initiated model downloads and optional local Ollama.

Selecting cloud speech sends the current recording to that provider. Selecting cloud enhancement sends the raw transcript and configured instructions. Providers have their own retention policies. Connection tests are explicit and may send a short test request for providers without a model-list endpoint.

History contains sensitive dictated text in ordinary local SQLite storage. OS disk encryption is recommended for data at rest. History can be disabled, expired, individually deleted, cleared or exported. Failed audio is memory-only and disappears on discard or exit. Exported data excludes secrets and audio. No logging of transcript text, window titles or credentials.

Push-to-talk uses Windows shortcut registration. While the registered shortcut is held, the local engine checks its configured keys for release. It stores no key events or typed text. Releasing during microphone startup cancels the attempt. Closing a failed popup manually discards the failed audio. The eight-second display timeout hides the popup while retaining the in-memory retry option in the main app.

## Byte assistant

By default, chat context lasts for the session. Optional Ollama memory stores up to four recent exchanges and twelve preferences in `byte-context.bin` encrypted for your Windows account. Clear conversation or disable memory and save to erase it. Local Kokoro speech is optional.

Optional “Hey Byte” listening keeps the microphone active while idle and transcribes short clips locally to detect the phrase. A recognized command can trigger an action. Screen description requests require approval each time. Electron obtains display thumbnails and sends only the selected frame to local Ollama. Hide private information first. App discovery reads the Windows Start app list. Manual and opt-in automatic update checks use GitHub even in local-only mode.

Byte Chat and Actions use the selected speech provider. The conversation stays in app memory, outside dictation history. Chat includes up to four previous exchanges for context with the Byte Ollama model or, if unset, the selected enhancement model. Changing provider or model resets context on the next request. Clear conversation removes the displayed session and context. Explicit local reminders survive restarts in reminders.json. Contact aliases are stored in local settings. Windows speech or optional local Piper voices read replies aloud unless disabled. Piper receives reply text via a local pipe and synthesizes audio in memory.

Local-only mode blocks cloud speech, cloud text inference and direct WhatsApp Business API calls. Explicit searches and app launches can still open external services. Opening a WhatsApp compose link shares the recipient and draft with WhatsApp and may leave them in browser history. Email compose delegates to the Windows mail handler. Direct Outlook submission uses your default account. Every draft handoff and direct submission requires separate confirmation. The WhatsApp token is kept in the Windows encrypted vault.
