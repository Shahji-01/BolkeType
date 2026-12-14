# GupShup Likho

## Why
Personal dictation should work across Windows applications without requiring an account or sending speech to a cloud service. This project implements the supplied master brief with local Whisper Small and explicit optional cloud integrations.

## What Changes
- Create a secure Electron/React desktop application and isolated Python inference service.
- Deliver recording, local and cloud transcription, four dictation modes and optional text enhancement.
- Add Windows shortcuts, tray, floating recorder and guarded clipboard insertion.
- Add model management, history, vocabulary, provider settings, privacy controls, diagnostics and onboarding.
- Add automated tests, benchmark tooling, installer and honest acceptance records.

## Capabilities
### New Capabilities
- `desktop-dictation`: recording lifecycle, hotkeys, tray, insertion and recovery.
- `speech-processing`: local models, multilingual transcription and cloud speech adapters.
- `text-enhancement`: modes, prompt safety, provider adapters and raw fallback.
- `personal-data`: settings, history, vocabulary, usage, export and privacy.
- `desktop-security`: IPC, service isolation, credentials and distribution.
### Modified Capabilities
None; the workspace is empty.

## Impact
New Electron/React/TypeScript/Vite application, FastAPI/faster-whisper Python service, SQLite schema and Windows installer. Explicit downloads require network access. Cloud credentials are optional. No existing implementation is replaced.
