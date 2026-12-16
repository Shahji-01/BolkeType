# Privacy

Defaults: local Whisper Small, no enhancement, no account, no telemetry, local history, no saved audio. Downloading a model contacts Hugging Face only when requested. Local-only mode rejects cloud requests; it still permits user-initiated model downloads and optional local Ollama.

Selecting cloud speech sends the current recording to that provider. Selecting cloud enhancement sends the raw transcript and configured instructions. Providers have their own retention policies. Connection tests are explicit and may send a short test request for providers without a model-list endpoint.

History contains sensitive dictated text in ordinary local SQLite storage. OS disk encryption is recommended for data at rest. History can be disabled, expired, individually deleted, cleared or exported. With recovery off, failed audio stays in memory until discard or exit. Exported data excludes secrets and audio. No logging of transcript text, window titles or credentials.

Push-to-talk uses Windows shortcut registration. While the registered shortcut is held, the local engine checks its configured keys for release. It stores no key events or typed text. Releasing during microphone startup cancels the attempt. Closing a failed popup manually discards the failed audio. The eight-second display timeout hides the popup while retaining the in-memory retry option in the main app.

## Byte assistant

When you separately enable voice interruption, the microphone also listens during spoken replies. These clips use local speech recognition and can only stop playback. Kokoro can keep its model loaded for three minutes between replies.

In local-only mode with Ollama, an approved selection or the description of an approved display can inform explicit follow-up questions for three minutes. Byte retains the reference in memory. “Clear context”, clearing the conversation, locking Windows, changing settings or quitting discards it. The visible conversation can still contain answers until cleared.

By default, chat context lasts for the session. Optional Ollama memory stores up to four recent exchanges and twelve preferences in `byte-context.bin` encrypted for your Windows account. Clear conversation or disable memory and save to erase it. Local Kokoro speech is optional.

Optional “Hey Byte” listening keeps the microphone active while idle and transcribes short clips locally to detect the phrase. A recognized command can trigger an action. Screen description requests require approval each time. Electron obtains display thumbnails and sends only the selected frame to local Ollama. Hide private information first. App discovery reads the Windows Start app list. Manual and opt-in automatic update checks use GitHub even in local-only mode.

Byte Chat and Actions use the selected speech provider. The conversation stays in app memory, outside dictation history. Chat includes up to four previous exchanges for context with the Byte Ollama model or, if unset, the selected enhancement model. Changing provider or model resets context on the next request. Clear conversation removes the displayed session and context. Explicit local reminders survive restarts in reminders.json. Contact aliases are stored in local settings. Windows speech or optional local Piper voices read replies aloud unless disabled. Piper receives reply text via a local pipe and synthesizes audio in memory.

Local-only mode blocks cloud speech, cloud text inference and direct WhatsApp Business API calls. Explicit searches and app launches can still open external services. Opening a WhatsApp compose link shares the recipient and draft with WhatsApp and may leave them in browser history. Email compose delegates to the Windows mail handler. Direct Outlook submission uses your default account. Every draft handoff and direct submission requires separate confirmation. The WhatsApp token is kept in the Windows encrypted vault.

## Studio

Studio writing requests use local Ollama. App-specific rules match a Windows process filename. Selection requests require approval and the editor must expose its selection. Source, preview and unsaved meeting text can remain visible until cleared or the app exits. Meeting recording requires consent and uses the microphone and any explicitly selected second input. A Windows loopback input can include other apps and notifications. Sections go to local Whisper. Saved notes use Windows account encryption in studio-library.bin. Delete them separately from dictation history. Local settings include unencrypted snippets, executable rules and routine definitions.

Byte Pocket encrypts transfer files with AES-GCM using a passphrase-derived key. This does not protect readable JSON exports, the OS clipboard or browser and keyboard services. Only transfer files to devices you trust. See the [Studio guide](STUDIO.md).

## Optional data in 0.10.0

Local recovery saves Windows-encrypted WAV checkpoints in recording-recovery. The app removes the active checkpoint on explicit cancellation or success. An unexpected renderer exit preserves the checkpoint without resuming capture. It keeps up to four interrupted recordings, checking the 24-hour expiry on startup and access. Closed applications cannot delete expired data until reopened. Recovery is independent of text history. Disable it to delete all checkpoints.

Optional live typing writes completed phrases to supported Windows controls before recording ends. The app checks the original window, process, field and caret before appending. Cancelling does not retract text already delivered to another application. Private sessions disable live typing. The selected companion is stored locally alongside its visibility, size and position.

Optional surrounding context reads up to 400 characters around a collapsed caret in supported controls during local-only dictation. The app skips detected password fields and terminals. Avoid use in sensitive documents. Explicit speech hints and imported terms are stored with normal settings. Voice notes are separate from history. Calendar exports are plain text. Pocket voice clips are encrypted when exported and stay in browser memory until cleared or the page closes.

## Optional usage reporting

A packaged build with explicit consent sends a random installation UUID, first-report flag and version to /api/metrics on active days. Local-only mode pauses reporting. Turning it off removes the local identifier. D1 stores a keyed hash with the IST day and version. Reporting queries cover 30 days and snapshot jobs prune older rows. Rotating the admin token changes the hashing key for device IDs and voting. Public votes use a separate hash per idea and remain with the idea. Download and share events retain only daily counts by source category for up to 365 days, subject to scheduled cleanup. Hosting providers process normal network metadata. No audio, transcripts or email addresses enter usage reports.

Optional automatic release checks contact GitHub on startup and every twelve hours. Manual checks contact GitHub on request. Unsigned previews show notifications with a fixed project release link. They never download or install binaries automatically.
