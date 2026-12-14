# Design

## Context
Windows 11, 16 GB target RAM, GTX 1650 with 4 GB VRAM, Node 24 and Python 3.12.

## Goals / Non-goals
Deliver privacy-first personal dictation with real native desktop integration. No billing, accounts, SaaS backend, voice command execution or fabricated streaming.

## Decisions
Electron main is the authority for IPC, provider calls and OS integration. Renderer only captures audio and displays data. Python owns SQLite and inference. See docs/ARCHITECTURE.md and DECISIONS.md for the boundary diagram and rationale.

Stop-and-transcribe is reliable for Whisper. Browser microphone capture produces mono WAV; PyAV resamples to 16 kHz. A bounded recording prevents unlimited memory growth. A session generation token suppresses cancelled results. Inference uses a single worker, GPU FP16 with CPU INT8 fallback. Downloads are explicit and distinguish file progress from byte progress.

safeStorage provides OS-backed encryption; fixed cloud endpoints prevent credential exfiltration to arbitrary configured hosts. User-selectable model identifiers avoid stale hardcoded model promises. A local-only gate is enforced in main, independent of UI settings. Pricing is user-entered and labeled estimates.

## Risks / Trade-offs
- Native inference cannot be forcibly interrupted safely within a thread; cancellation immediately suppresses results and the worker finishes in the background.
- Clipboard paste cannot prove an application accepted text. Focus and input dispatch are verified; compatibility requires manual testing. Rich clipboard data uses direct Unicode input for short single-line results and manual copy for longer text.
- CUDA driver capability does not establish compatible runtime DLLs; CPU fallback is mandatory.
- Managed runtime packaging increases installer size but excludes model weights. Signing requires a certificate outside this project.
- Semantic preservation is prompted and checked for numbers/identifiers, not guaranteed by a model.

## Migration / Rollback
Initial SQLite migration is idempotent. User data lives outside installed binaries. Upgrades preserve user data; uninstall does not silently delete it. Backups are user-triggered JSON exports.

## Validation
Unit/integration tests use mocked providers and temporary databases. Electron E2E verifies launch, onboarding, settings and lifecycle. Real microphone, multilingual quality, cross-application insertion and long-session tests are separate acceptance gates. Never mark unexecuted gates complete.
