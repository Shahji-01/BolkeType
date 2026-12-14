# GupShup Likho 0.7.0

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

1. From the project root, run `Get-FileHash .\release\0.7.0\GupShup-Likho-Setup-0.7.0.exe` in PowerShell. Compare the SHA-256 digest with the adjacent `.sha256` file to check file integrity. The digest does not authenticate the publisher.
2. Run `release\0.7.0\GupShup-Likho-Setup-0.7.0.exe`. To try the app without installing it, keep the unpacked directory together and open `release\0.7.0\win-unpacked\GupShup Likho.exe`.
3. Select and test a microphone. Choose **Download model** for Whisper Small with an internet connection. After download, local dictation works offline. No API key is required.
4. Focus a text field. Hold **Ctrl+Shift+Space**, speak after the start cue, then release the keys. **Escape** cancels a recording. The app transcribes after recording stops.
5. Review the result. Focus the destination and press **Ctrl+Alt+Shift+V** to insert it, or use Copy. Enable it under **Settings → Shortcuts & insertion → After transcription** for automatic insertion. **Ctrl+Shift+L** opens the app. Quit from the tray to stop the service.

## Included

- Verbatim, Clean, Smart and Developer modes, vocabulary, a floating recorder and searchable local history.
- Local CPU or NVIDIA inference, optional speech providers and optional model-based rewriting. See [provider configuration](PROVIDERS.md).
- Focus checks before insertion and a warning when text appears unusually long or repetitive. The original transcript remains available.
- Local-only processing by default. History starts enabled with 30-day retention. The local database contains plaintext transcripts. Change retention or disable history in the privacy settings. Clear sensitive data before uninstalling because user files can remain.

## Preview limits

Recordings stop at three minutes. Live partial transcripts are unavailable. Use manual copy for terminals, multiline text or unsupported fields. Automatic insertion depends on the target app and Windows privilege level. Review important names, numbers and commands.

See [verification results](../PROJECT_STATUS.md), the [manual acceptance checklist](TESTING.md) and [troubleshooting](TROUBLESHOOTING.md) before deploying to another machine.
