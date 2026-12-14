# Privacy

Defaults: local Whisper Small, no enhancement, no account, no telemetry, local history, no saved audio. Downloading a model contacts Hugging Face only when requested. Local-only mode rejects cloud requests; it still permits user-initiated model downloads and optional local Ollama.

Selecting cloud speech sends the current recording to that provider. Selecting cloud enhancement sends the raw transcript and configured instructions. Providers have their own retention policies. Connection tests are explicit and may send a short test request for providers without a model-list endpoint.

History contains sensitive dictated text in ordinary local SQLite storage. OS disk encryption is recommended for data at rest. History can be disabled, expired, individually deleted, cleared or exported. Failed audio is memory-only and disappears on discard or exit. Exported data excludes secrets and audio. No logging of transcript text, window titles or credentials.

Push-to-talk uses Windows shortcut registration. While the registered shortcut is held, the local engine checks its configured keys for release. It stores no key events or typed text. Releasing during microphone startup cancels the attempt. Closing a failed popup manually discards the failed audio. The eight-second display timeout hides the popup while retaining the in-memory retry option in the main app.
