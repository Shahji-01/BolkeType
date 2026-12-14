# GupShup Likho 0.7.0 — Windows preview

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
