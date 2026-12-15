# BolKe Type 0.15.0

This release candidate brings background hands-free chat, a configurable conversation shortcut, improved quiet speech detection and more expressive spoken replies. Use the tray menu or say “end the conversation” to stop. Check the microphone in Settings → General before starting.

The default build is free. Feedback remains available when contributions are disabled. Local payment simulations are for development only.

## Previous 0.14.0 previews

## Local Windows preview RC23

- Hands-free checks every audio block for speech and boosts quiet questions before local transcription. Byte shows when it hears speech, needs a repeat or detects no voice. Check Settings → General to test your microphone.

- The sidebar again groups Home, Byte, Studio, History and Vocabulary under Workspace. Preferences includes AI Modes, Providers, Settings, Diagnostics and Support & feedback. Ctrl+K and settings search still work.
- Ctrl+Alt+B toggles hands-free chat. Choose another combination in Settings → Byte. Turn on Keep talking while using other apps to continue when minimized. Say “end the conversation” while Byte is listening or use the tray menu to stop.
- Search settings for “mic”, “paste” or “Mira”. Changes in the Settings tabs remain pending while switching pages. Save or discard them before quitting. Companion controls apply immediately.
- With the companion hidden, recording uses a compact meter on the active display. After silence, choose Record again to capture fresh audio. Other recoverable processing failures retain Retry for the previous recording.
- Switch, Dot and Byte show the recording timer. Setup includes voice playback. Byte can use expressive local speech when its voice files are installed.
- Under Refine with Byte, try “change Monday to Tuesday”, “Monday ki jagah Tuesday likho” or “कल की जगह आज लिखो”. These exact edits and removing the last sentence work offline without Ollama. Ambiguous matches require a more specific phrase. Accept a preview to change the draft.
- History loads matching results in batches of 30 and searches both the spoken and final versions. New entries appear after successful storage.

## Changes in 0.14.0

- Byte now puts the conversation first, keeps the composer below the thread, and groups Chat, Actions, hands-free controls and preferences in one toolbar.
- Home has a separate output selector. Keep As spoken for the usual delivery behavior. Roman Hinglish, Hindi, English and Tech Hinglish use a local Ollama model and open for review.
- Open Refine with Byte below a transcript to type or speak a change. Review the two versions, accept or discard, and undo up to ten draft changes. Earlier insertions stay untouched.
- Settings → Tuning compares installed models, measures recognition and insertion times, and offers a five-sentence voice check. Battery saver pauses model preloading and optional live previews on battery power.
- With automatic correction learning off, copying or inserting the same correction in three distinct dictations prompts a local Vocabulary suggestion. Pending counts are kept in memory and cleared on lock or entry into a private session.
- The standard installer includes NVIDIA acceleration and falls back to CPU. Choose the smaller CPU installer on PCs without a compatible NVIDIA GPU. Both editions use the same settings and model folder. Install one edition at a time.
- A held dictation or Byte button stays active while focus moves within the window. Releasing the pointer, losing capture or leaving the window ends the hold. Late releases cannot finish a newer recording.
- New profiles unload idle speech models after ten minutes. The first dictation after unloading may take longer. You can change this in Studio.
- The compact sidebar keeps setup and privacy controls within reach. A live input meter and elapsed time show when the microphone is listening.
- New profiles start with Fast mode and model warmup enabled. Existing preferences are preserved. Dictation now dispatches text before saving history and usage.
- Quick setup shows microphone levels on request, recommends a model for your hardware and lets you retry interrupted downloads.
- Use the arrow keys and Enter in the command palette. Press Escape to close it and return focus.
- Ask Byte “Mera shortcut kya hai?” or “Where is my text?” for local guidance based on your settings. Private chats skip saved memories. Use Remember spelling after a correction to save a preferred spelling.
- If your microphone disconnects, review any partial dictation before inserting it. Byte discards interrupted commands. The local engine can retry a failed connection without repeating insertion.
- Switch and Dot join Byte with animated displays, a voice meter and persistent desktop selection.
- Live typing is optional for supported Windows edit controls. Already inserted text remains on cancellation.
- Smart mode understands more Hindi and Hinglish corrections. Optional learning recognizes capitalization and joined words.
- Hands-free chat renews its two-minute idle timeout after replies. Enabled voice interruption can pause playback.
- Idle unloading and primary window recovery are available. Encrypted recording recovery still requires opt-in.
- Local builds are unsigned. Automatic installation requires release publisher metadata. The release workflow checks signatures on the installer, desktop and engine.

## Changes in 0.13.0

- Quick setup checks the default microphone and recommends local speech, shortcuts and an installed English voice. Model downloads require a click.
- Fast mode uses shorter recognition windows, reuses language detection work and supports rolling previews. Studio shows decode and input dispatch times separately.
- Use app presets for direct typing, local hints for names, Hindi punctuation commands in Smart mode and common technical spellings in Developer mode.
- Existing users retain their settings. Switch to Fast on Home and enable live text in Studio to try the changes.

## Changes in 0.12.0

- Choose **Accuracy** on Home to switch to **Fast**. Local recognition then preloads model weights and transcribes during pauses. Switch back for the configured beam size. The two options can also be set separately in Studio.
- Use **Studio → Personalize → Direct typing** for editors where standard clipboard paste is unreliable. Windows now rechecks the native child window when available and rejects recognized password controls.
- **Writing Twin** derives editable style settings from a sample, then uses local Ollama for drafts. Review the draft before insertion.
- Local language choices include **Auto per phrase**, Hinglish and ten additional languages. Optional currency rules recognize common rupee expressions.
- Byte can show provisional text and move away from a native typing caret. Right-click Byte for quick commands and Studio.

## Changes in 0.11.1

The Windows sidebar and landing page share optional support amounts, a custom amount and a contact form for questions, feedback, custom requests and bug reports. Payments stay disabled without a configured destination. No account or payment is required to use the app.

## Changes in 0.11.0

See the [Studio guide](STUDIO.md) for hands-free local conversation, app exclusions, private dictation, title rules, extended recording, semantic note search, developer prompts and direct Pocket transfers. The VS Code extension can include selected diagnostics in a local prompt. It waits for the chosen local port before offering to open it.

## Changes in 0.10.1

Fresh profiles default to automatic insertion. Change the preference in setup, Home or Settings. Older profiles retain the saved choice. The app now points to the configured paste shortcut when focus changes and suggests a next step for common microphone, model and provider errors. The website includes interactive Byte examples and links to Pocket and the VS Code helper.

## Changes in 0.10.0

Local speech previews now accumulate earlier words using a sliding window. Personalize includes optional mixed-language recognition, contextual name hints, confidence review, encrypted interrupted-recording recovery, pointer-relative placement and accent colors. History can load prior saved edits. New actions include selected text edits, categorized voice notes, meeting follow-ups, a second meeting input and English speech translation. Byte Pocket supports encrypted voice files. The VS Code helper exports selected symbols and runs user-approved workspace tasks.

The [Studio guide](STUDIO.md) covers dictation previews, local editing, encrypted notes, meetings and the separate VS Code helper. Optional controls are disabled or unassigned initially.

See the [Byte guide](BYTE.md) for voice interruption, chained actions, audio-driven expressions, multilingual speech input and temporary local context.

Windows x64 preview built on 14 December 2026. The per-user NSIS installer is unsigned. The packaged app includes Electron, Python, faster-whisper and NVIDIA cuBLAS. Model files are a separate download.

## Byte assistant in 0.7.0

Byte can now discover installed Windows apps, report whether supported windows came to the front, control media playback and work with files in Documents. Try “Open VS Code”, “Search Google for Python tutorials”, or “Open WhatsApp”. Automatic mode skips approval for recognized launches and searches. Every outgoing draft or message still gets a separate review.

Local Ollama answers stream into the conversation. Hands-free listening, saved preferences, automatic update checks and one-time screen descriptions are optional. The local Windows installer does not bundle Ollama, Kokoro or any model weights.

## Release procedure

Use `npm run dist:win` after packaging the engine. This creates local artifacts without publishing. Run `npm run site:build` and `npm run site:test` to verify the local installer links.

For a signed build, configure the GitHub environment `windows-signing` with `WINDOWS_CERTIFICATE` and `WINDOWS_CERTIFICATE_PASSWORD`. Run **Signed Windows release** with publication disabled to create a draft. Verify its signature, checksum, clean install, upgrade and rollback in a disposable Windows environment. Keep the draft private pending review. Configure Pages for GitHub Actions before deploying. The publish option creates a new release, so do not use it with an existing tag or draft for that version.

The [Byte guide](BYTE.md) covers separate voice shortcuts, editable message and email drafts, explicit approval, reminders and supported commands. Direct delivery is opt-in and requires compatible accounts. The update keeps your dictation and privacy settings.

## Shortcut controls in 0.5.1

In **Settings → Shortcuts & insertion**, click the shortcut you want to change, press the combination together, release it and choose **Save settings**. Press **Esc** to cancel or use **×** to clear the optional extra push-to-talk shortcut. Setup uses the same controls.

The app pauses its own global shortcuts during capture. Windows and other applications can still reserve combinations. If a shortcut is unavailable, choose a different one.

## Recording feedback in 0.5.0

- **Ctrl+Shift+Space** now defaults to hold. Existing custom shortcuts retain toggle behavior until changed. Choose **Settings → Shortcuts & insertion → Main shortcut behavior** and save to switch modes. **Ctrl+Alt+Space** remains a separate hold shortcut. Held recordings ignore silence and stop on release, cancellation or the three-minute limit.
- In **Settings → General**, preview the start tone or turn off **Dictation sounds** and save. Rising notes signal capture, falling notes signal stop, and separate tones indicate completion, failure or cancellation.
- With Byte visible, the floating panel and completion toast stay hidden. Byte shows a timer and status. Right-click for available actions such as Retry or Copy. Double-click to see the transcript or error in the main window.

## Byte

Enable **Settings → General → Show Byte** or choose **Show Byte** from the tray. Hold Byte for about 0.3 seconds, wait for the orange light, speak and release to transcribe. Drag immediately to move it. Double-click to open the app. Right-click for size, position reset, settings, hide or quit. Size and position are saved locally.

Hover to catch Byte’s eye and wait a second for a wink. A quick tap brings up hearts. During a drag the case follows your speed and settles when you stop. Windows reduced motion keeps the expressions and disables the tilt, bounce and animated effects.

Byte uses a transparent shell with animated pixels. The waveform follows the microphone level. After 45 seconds of idle time, Byte sleeps until you hover or start a dictation. Hiding Byte while holding it cancels that recording.

## Changes in 0.3.0

- Hold **Ctrl+Alt+Space** in a Windows text field. Wait for the listening indicator, speak and release any shortcut key to transcribe. Alternatively, hold the **Hold to talk** button on Home with a mouse, touch, Space or Enter.
- Configure or clear **Push-to-talk shortcut** under **Settings → Shortcuts & insertion**. The separate **Ctrl+Shift+Space** toggle remains available. A conflict with one shortcut leaves the other available shortcuts usable.
- The failure popup offers **×**, **Close** and **Escape** to dismiss and discard retry audio. It also hides automatically after eight seconds. Automatic hiding leaves Retry available in the main window until you discard the recording, start a new one or quit.
- Releasing before the microphone opens cancels the attempt. Silence detection no longer ends a held recording. Escape cancels it and the three-minute cap still applies.

## Also available since 0.2.0

- Dedicated setup guide, light and dark workspaces, new recorder and floating panel. Home now exposes mode, language, microphone settings and missing model downloads.
- Settings are grouped into General, Shortcuts & insertion, Speech, Privacy and Usage. The automatic option is labeled **Insert automatically**.
- A shortcut conflict no longer prevents setup or unrelated settings saves. When Windows reports a conflict, use **Edit shortcuts**, choose available combinations and save. Until then, use the recorder button.
- The website opens locally at `release/website/index.html`. It uses example text and requires no microphone permission.
- Quit an earlier build from its tray menu before opening this version. Both versions use the same user profile.

## Getting started

1. From the project root, run `Get-FileHash .\release\0.15.0\BolKe-Type-Setup-0.15.0.exe` in PowerShell. Compare the SHA-256 digest with the adjacent `.sha256` file to check file integrity. The digest does not authenticate the publisher.
2. Run `release\0.15.0\BolKe-Type-Setup-0.15.0.exe`. To try the app without installing it, keep the unpacked directory together and open `release\0.15.0\win-unpacked\BolKe Type.exe`.
3. Select and test a microphone. Choose **Download model** for Whisper Small with an internet connection. After download, local dictation works offline. No API key is required.
4. Focus a text field. Hold **Ctrl+Shift+Space**, speak after the start cue, then release the keys. **Escape** cancels a recording. The app transcribes after recording stops.
5. Keep your editor focused for automatic insertion. If the text is still in preview, focus the destination and press **Ctrl+Alt+Shift+V** or use Copy. Check **Home → After transcription** to change the default. **Ctrl+Shift+L** opens the app. Quit from the tray to stop the service.

## Included

- Verbatim, Clean, Smart and Developer modes, vocabulary, a floating recorder and searchable local history.
- Local CPU or NVIDIA inference, optional speech providers and optional model-based rewriting. See [provider configuration](PROVIDERS.md).
- Focus checks before insertion and a warning when text appears unusually long or repetitive. The original transcript remains available.
- Local-only processing by default. History starts enabled with 30-day retention. The local database contains plaintext transcripts. Change retention or disable history in the privacy settings. Clear sensitive data before uninstalling because user files can remain.

## Preview limits

In one local CUDA benchmark, Whisper Small took 5.46 seconds cold and 1.44 seconds warm to decode the first 0.8 seconds of synthetic English audio. The warm four-second final pass took 1.92 seconds. Timings depend on hardware and load. Slow previews can delay final decoding. Turn off live preview to avoid this queue. See [project status](../PROJECT_STATUS.md) for the test setup and remaining roadmap.

Recordings stop at three minutes by default. Local-only dictation can be extended to ten minutes. Optional local previews show recent speech. Use manual copy for terminals, multiline text or unsupported fields. Automatic insertion depends on the target app and Windows privilege level. Review important names, numbers and commands.

See [verification results](../PROJECT_STATUS.md), the [manual acceptance checklist](TESTING.md) and [troubleshooting](TROUBLESHOOTING.md) before deploying to another machine.
