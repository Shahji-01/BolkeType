# BolKe Type 0.14.0 — Windows preview

Choose Switch, Dot or Byte in Settings → General. The new companions use transparent artwork, animated LED expressions and a microphone meter. They share assistant preferences and controls. See the [companion and live typing guide](docs/STUDIO.md).

179 TypeScript tests and 21 Python tests passed. Packaged checks verified the companion selector, hover and meter states, saved choice, voice captions and recovery after an interrupted renderer. A real hidden Edit control with a simulated foreground report accepted Hindi and emoji and rejected selected text, password mode and a changed caret. External editor compatibility and real multilingual accuracy still require broader testing. The installer is unsigned. The release workflow requires a signing certificate and published builds to verify updating.

## 0.13.0 — Windows preview

This unsigned build adds guided local setup, shorter Fast inference windows, rolling previews, preferred spellings, Hindi punctuation and direct typing presets. See the [Studio guide](docs/STUDIO.md) and [validation checklist](openspec/changes/refine-windows-dictation/tasks.md).

On this PC, the packaged app took 544, 506 and 435 ms from Stop to completed preview for the full synthetic English fixture with automatic language selection. It retained the final phrase in each run. With an earlier stop in the audio followed by digital silence, Fast measured 22 and 35 ms. These measurements exclude physical shortcut release and editor delivery.

173 TypeScript tests, 20 Python tests, ten strict OpenSpec checks, type checking, lint, setup, Studio and five website widths passed. Headless Chrome preserved mixed-script draft text across five local field types. Native Windows input remains unverified for this release. Chrome and VS Code could not acquire foreground focus. The native Unicode check failed. The Word test hit a cleanup bug, now corrected but unverified. Cursor was unavailable. Live third-party drafts and multilingual microphone quality remain open checks.

## 0.12.0 — Windows preview

The unsigned local build adds optional Fast recognition and preloading, focus safeguards and direct typing, Writing Twin profiles, per-phrase language detection and Byte captions and reactions. See the [Studio guide](docs/STUDIO.md) and [remaining validation](openspec/changes/improve-everyday-dictation/tasks.md).

Six packaged checks passed, including shortcut insertion and clipboard preservation in Chrome and VS Code. With synthetic English audio and a long pause, warm time from Stop to preview measured 2,116 ms in Accuracy and 189 ms in Fast. Fast took 975 ms with a shorter pause. Separate editor runs reported 3,139 ms in Chrome and 4,777 ms in VS Code from stop to app completion. These are single runs on one Windows machine. Live multilingual speech and performance across hardware still need validation.

## 0.11.0 — Windows preview

See the [Studio guide](docs/STUDIO.md), [verification instructions](docs/TESTING.md) and [OpenSpec checklist](openspec/changes/upgrade-voice-workspace/tasks.md). Build output is local and unsigned.

- Passed 140 TypeScript tests, 17 Python tests and eight strict OpenSpec checks, plus lint, type checking, Ruff and the mock VS Code extension host.
- Checked packaged Windows onboarding, shortcut capture, encrypted notes and recovery, synthetic meeting and dictation, local semantic search, hands-free chat start and stop, and synthetic speech to a local Ollama reply. The test profile uses restricted actions and disables spoken output.
- Verified direct Pocket QR pairing, text in both directions and clip transfer between Chrome and packaged Electron on one computer. Separate browser tests check mutual confirmation and a full-size synthetic payload.
- With Whisper Small on CUDA, one synthetic 0.8-second sample took 5,455 ms to preview cold and 1,442 ms warm. A four-second final decode took 1,916 ms warm. These are single-run observations. The CPU check in `scripts/check-extended.py` verified a ten-minute WAV with speech at the end and rejected one additional sample.
- Still pending physical-phone validation, sustained real-microphone testing across accents, automatic speaker separation, native mobile clients, background device sync, broader Windows editor verification, signed updates and installer upgrade testing. Desktop capture and editor support depend on Windows permissions and target behavior.

## 0.10.1 — Windows preview

The local [site](release/website/index.html) showcases Byte, Studio, Pocket and the VS Code extension. New profiles select automatic insertion. Saved choices persist. See [release notes](docs/RELEASE_NOTES.md).

131 TypeScript tests, seven OpenSpec checks, lint and type checking passed. The local site passed five viewport widths, Byte interactions, Pocket voice and note checks, and download integrity verification. Packaged checks passed across runs for onboarding, saved insertion choices, synthetic dictation, silent input guidance, overlay dismissal and automatic Chrome insertion. VS Code insertion could not be confirmed in this build. A separate Chrome window took focus during the hold test. The test stopped without sending further input. Production destination checks remain enabled.

## 0.10.0 — Windows preview

The [Studio guide](docs/STUDIO.md) covers setup. The installer is unsigned and the development website is local. The [OpenSpec checklist](openspec/changes/upgrade-local-dictation/tasks.md) tracks the unfinished work.

130 TypeScript tests, 16 Python tests and seven strict OpenSpec checks passed. Lint, type checking and Ruff passed. Packaged tests passed across reruns for Chrome selected-text rewrite and undo, shortcut capture, dictation into Chrome and VS Code, plus Studio. The first run during packaging failed to read a Chrome selection, suspend a shortcut and focus the synthetic VS Code target. Those three passed after packaging. A Studio test selector was corrected and the extended test passed separately.

Studio used synthetic speech for meeting capture, rolling preview, final transcript, encrypted checkpoint recovery and cleanup, imported encrypted WAV transcription and revision retrieval. Recovery simulated an interruption using a saved checkpoint. No forced crash or real meeting was tested. The site passed five widths, file checksum, encrypted note import with passphrase rejection, and simulated microphone recording. VS Code accepted the VSIX in a disposable profile. Run `node scripts/test-vscode.mjs` to check task approval and symbol export with a mock editor. Live workspace tasks were not run.

On this PC `scripts/benchmark-preview.py` measured CUDA Whisper Small against a synthetic English fixture. The first 0.8 seconds of speech took 4.405 seconds to decode cold and 1.617 seconds warm. Four seconds of speech took 1.920 seconds to finalize warm with confidence checking. These are single engine timings excluding capture, queueing, display and insertion. Subsecond targets remain unmet. This build does overlapping local decoding, not continuous decoder streaming.

Still open are accuracy and latency across accents, long meetings, source separation, automatic speaker identification, real phone testing, a wireless remote, device sync, direct calendar APIs, full project launch by voice, model training, privileged editor coverage, signed upgrades and publication.

## Studio in 0.9.0

Read the [Studio guide](docs/STUDIO.md) for setup and limitations. The local setup executable is unsigned. All 124 TypeScript unit tests, 16 Python tests and six strict OpenSpec changes passed. Across packaged runs, tests covered all eight shortcut fields, editable unsent drafts, Chrome and VS Code insertion, captions, encrypted notes, consent gating, a synthetic meeting and the local preview followed by final transcription. The packaged app rewrote a selected phrase in an isolated Chrome text area and restored the original text with the assigned Undo shortcut. Chrome had Windows accessibility enabled for this test. A future deadline was initially mistranslated as today. The corrected local rewrite preserved tomorrow and 5 PM.

The site passed at five widths with checksum verification. Byte Pocket passed an encrypted note round trip and wrong-passphrase test. VS Code accepted the VSIX in a disposable profile. A real meeting with multiple speakers, the performance targets, full Windows upgrade testing, code signing and publication remain unverified. See the [OpenSpec tasks](openspec/changes/add-writing-studio/tasks.md).

## Earlier preview

## Byte in 0.8.0

The unsigned installer and website were built locally. The website passed five responsive widths and checksum verification. All 111 TypeScript tests, 16 Python tests and five strict OpenSpec changes passed, along with lint and type checks. See the [Byte guide](docs/BYTE.md) for the new controls.

Packaged tests used an isolated profile. Kokoro began the same short greeting in 3.92 seconds cold and 1.38 seconds warm, excluding microphone transcription and model generation. The mouth animation received audio levels. The synthetic stop clip ended a longer reply and dismissed its caption in 3.30 seconds after clip submission. A shorter reply ended before interruption. Synthetic wake input passed with one second of silence before the phrase after an initial timeout. Real microphone echo and human multilingual accuracy remain unverified.

Two chained file requests created a folder and file, then renamed and moved the file in temporary Documents. A local follow-up correctly identified the app in a sample screenshot without writing a chat cache. The full desktop suite was not repeated for this build.

## Earlier 0.7.0 release

Built and tested on 14 December 2026. See the [release notes](docs/RELEASE_NOTES.md) to run the unsigned installer or unpacked app. The [OpenSpec change](openspec/changes/build-gupshup-likho/proposal.md) remains active until the remaining [acceptance tasks](openspec/changes/build-gupshup-likho/tasks.md) have evidence.

## Byte in 0.7.0

The packaged app brought VS Code, WhatsApp and Chrome to the foreground. WhatsApp later lost focus. English, Hindi and Hinglish text prompts received English answers with speech playback. A synthetic “Hey Byte, what time is it?” clip triggered a local time reply. The screen test declined capture first, then used only a sample screenshot and received a matching description from the local model.

Strict OpenSpec validation passed for all five changes. The 91 TypeScript tests, 12 Python tests, ESLint and Ruff passed. Packaged checks passed across runs, including a separate Chrome and VS Code insertion run after foreground-related failures. Changing focus during dictation can still trigger manual paste. A local Ollama test found 208 Start entries, created and moved a test file, streamed a reply, recalled a saved preference and conversation after restart and erased the cache. The website passed at 320, 390, 768, 1024 and 1440 pixels with installer checksum verification.

See [Byte](docs/BYTE.md) for local memory, wake listening, speech controls and desktop tasks. A 100-run CUDA benchmark repeated the same 8.74-second synthetic English sample. Median latency was 2.24 seconds with zero word errors. This does not establish human microphone accuracy or long-session stability.

Public release still needs a trusted signing certificate and GitHub access. The manual signed release workflow defaults to a draft. Clean installation, upgrade, live provider delivery and independent review remain separate acceptance checks.

## Earlier checks in 0.6.0

See the [Byte guide](docs/BYTE.md) for setup. All 73 TypeScript tests, 12 Python tests, ESLint, Ruff and five strict OpenSpec validations passed. Eight packaged checks passed across runs. Two pointer and hold checks needed retries. Coverage includes shortcut capture, Windows voice enumeration, contact setup, editing and discarding a WhatsApp draft, an email template and synthetic speech through Whisper Small on CUDA. Assistant speech stayed out of the target editor and dictation history.

The packaged app passed caption placement, dismissal and focus tests. Synthetic speech reached the VS Code confirmation through Chat. Launch tests cancelled at approval or used mocks. Delivery tests used mocks. Live messaging and human Hindi and Hinglish audio remain unverified. Local Gemma 3 4B answered English, Hindi and Hinglish questions with Piper playback in the packaged app. A synthetic Hindi microphone test completed with transcription errors. The optional model download and Chrome and VS Code insertion checks were skipped. The site passed responsive checks and its installer matched the unsigned 690,860,954-byte release by SHA-256.

## Shortcut capture

The packaged 0.5.1 app passed the shortcut capture test in an isolated profile. It covers both onboarding controls, all four Settings bindings, cancellation, focus changes, clearing the optional shortcut, invalid and duplicate combinations, global registration and persistence after reloading. The following desktop verification details describe 0.5.0.

## Byte

The [companion](openspec/changes/add-byte-companion/tasks.md) is opt-in. The packaged build passed five offline tests, including Byte’s restricted access, resizing, drag, double-click, hold and release with synthetic speech, and dismissal. Two additional tests passed in isolated Windows editors. The model download was skipped for this release. Run `node scripts/preview-byte.mjs` after building to regenerate the [expression sheet](docs/previews/byte.png) with simulated states.

## Push-to-talk and popup dismissal

The [OpenSpec checklist](openspec/changes/add-push-to-talk/tasks.md) tracks the new shortcut, held button and failure popup. Ctrl+Shift+Space defaults to hold and can be switched to toggle. Existing custom bindings keep toggle mode. Windows reported a conflict with the optional Ctrl+Alt+Space during verification. Clear or change that shortcut if unavailable. Review [release notes](docs/RELEASE_NOTES.md) for settings and dismissal behavior.

Version 0.5.1 passed 35 TypeScript tests, ESLint, type checking and strict OpenSpec validation. The packaged tests verified the panel handoff during capture, oscillator creation and muting, main shortcut hold in Chrome (Ctrl+Shift+F8) and toggle in VS Code (Ctrl+Shift+F9). The Chrome test passed on a separate run after focus loss. Actual speaker output and microphone quality require a hardware check. The desktop test used a silent virtual microphone to verify button release, both popup dismissal controls and the automatic eight-second timeout.

The 0.3.0 unpacked app passed six offline Playwright checks, including Whisper Small on CUDA, Chrome push-to-talk with Ctrl+Shift+F8, VS Code toggle with Ctrl+Shift+F9, target text and clipboard preservation. The editor tests used isolated test documents and synthetic speech. The default hold shortcut can be changed if unavailable.

A seventh packaged check verified downloading Tiny and confirming its removal. The original download timed out and a first retry failed. The test passed on retry with process-only HF_HUB_DISABLE_XET=1, HF_HUB_DOWNLOAD_TIMEOUT=60 and HF_HUB_ETAG_TIMEOUT=30. The installed app keeps the default network settings.

The earlier unsigned installer was 690,818,499 bytes. The rebuilt site passed at five viewport sizes and the download copy matched the release SHA-256. The installer itself has not been installed or tested on a fresh PC.

## Design update for 0.2.0

The [design checklist](openspec/changes/redesign-desktop-and-landing/tasks.md) covers the recorder, light and dark themes, onboarding, settings and the [landing page](docs/previews/website-full.png). UI screenshots use illustrative dictations. The original product acceptance gates below remain open.

- The 0.2.0 unpacked build passed six desktop checks. These included all seven workspace screens at 900 × 650, grouped settings, Tiny download and confirmed removal, synthetic Whisper Small CUDA dictation and text insertion. Windows reported a conflict on the default shortcut. Setup and unrelated saves worked after the fix. The isolated editor tests used Ctrl+Shift+F9.
- The site passed Chrome tests at 320, 390, 768, 1024 and 1440 pixels, including four sample modes, replay, navigation, FAQ, local assets and installer hash. The site is built locally and has not been published.
- The current TypeScript suite, type checking, ESLint and Ruff passed. Python engine tests and performance figures below are from the original engine verification. The engine was unchanged.

## Environment inspection (2026-12-14)
- Empty workspace; no existing source or Git repository.
- Windows 11 build 26300; PowerShell 5.1.
- Node 24.13.1; npm 10.8.1; pnpm 9.15.4; Python 3.12.4.
- NVIDIA GTX 1650, 4 GB VRAM; driver 592.27; advertised CUDA capability 13.1.
- Approximately 184 GiB free on D:.
- PowerShell blocks npm.ps1; use npm.cmd.

## Implementation checklist

- [x] Phase 0 — Architecture, data model, security, privacy, decisions and OpenSpec proposal, design, specs and tasks.
- [x] Phase 1 — Sandboxed Electron app, typed IPC, tray, global shortcuts and persistent settings.
- [x] Phase 2 — Authenticated local engine, SQLite, explicit model management, Whisper Small, VAD and CPU fallback.
- [x] Phase 3 — Microphone selection, recording, overlay, cancel, retry and preview. Tested with a virtual input.
- [x] Phase 4 — Four editing modes, vocabulary, optional speech and editing adapters, original transcript fallback and review for suspicious repetitions.
- [x] Phase 5 — Windows focus checks, clipboard restoration, Unicode input and manual fallback. Tested in isolated Chrome and VS Code windows.
- [x] Phase 6 — Onboarding, home, history, vocabulary, modes, providers, privacy, settings and diagnostics.
- [x] Phase 7 — Automated suites, dependency checks and synthetic audio benchmark.
- [x] Phase 8 — Preview installer, packaged app testing, release notes and troubleshooting.
- [ ] Finish manual and independent release checks below.

## Previous verification for 0.1.0 and 0.2.0

| Check | Result |
| --- | --- |
| OpenSpec 2.4.1 | Strict validation passed for the active change |
| TypeScript and Python | 28 TypeScript tests and 5 Python tests passed. Type checking, ESLint, Ruff and pip dependency checks passed |
| Windows packaged app | All 6 Playwright tests passed on the final unpacked build with `npm.cmd run test:packaged -- --windows-apps --download-model` |
| Desktop and security | Onboarding, persisted vocabulary, renderer isolation, rejected invalid IPC, encrypted test key, service restart and shutdown exercised |
| Speech | Synthetic English WAV through a virtual microphone, real Whisper Small on CUDA, history and cancellation. Tiny downloaded and removed through the UI |
| Insertion | Global shortcut, matching inserted text and unchanged clipboard text in Chrome and VS Code. Separate Windows Unicode test covered Hindi input, invalid PID and closed targets |
| Dependency review | Production npm audit and Python audit reported no known vulnerabilities at check time. Full npm audit reported 11 moderate development dependency findings in build tooling |
| Output | Unsigned x64 NSIS installer, 688,920,113 bytes. Checked against the adjacent SHA-256 file. The installer itself was not run |

An earlier clipboard test left a temporary test phrase behind. The previous clipboard entry was restored from Windows clipboard history. The Unicode test now uses direct input without replacing clipboard content.

## Performance on this machine

The [benchmark](docs/TESTING.md) ran the same 8.738-second synthetic English clip 20 times through Small on CUDA. The first transcription took 5.596 seconds including model load. Median latency for the next 19 was 2.229 seconds. Peak sampled engine process RAM was 770.92 MiB. Device-wide VRAM peaked at 1,464.86 MiB including other applications. CPU fallback also ran successfully before installing cuBLAS. These timings exclude desktop interaction and do not measure recognition quality on human speech.

## Remaining acceptance

- [ ] Test physical microphone permissions, disconnects and human English, Hindi and Hinglish recordings against reviewed references.
- [ ] Test more destinations including a mail or chat composer, rich clipboard formats, elevated windows and manual fallback.
- [ ] Exercise optional providers with authorized accounts and compatible models. Automated adapter tests used simulated responses.
- [ ] Profile long sessions, review dependency advisories and complete independent security review.
- [ ] Sign for distribution when a certificate is available. Verify clean install, upgrade, uninstall and CPU-only operation on a separate Windows system.

See [test procedures](docs/TESTING.md), [technical decisions](DECISIONS.md) and [provider configuration](docs/PROVIDERS.md).
