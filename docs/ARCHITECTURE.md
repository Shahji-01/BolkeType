# GupShup Likho architecture

Electron owns windows, shortcuts, the tray, the OS-backed key vault and clipboard. A sandboxed React renderer captures microphone audio and presents the application. A private Python child process owns SQLite and local Whisper inference. Cloud requests run in Electron so credentials never cross the local service boundary.

```mermaid
flowchart LR
  UI[Sandboxed React UI / microphone] -->|validated IPC| Main[Electron main]
  Main --> Vault[Windows DPAPI via safeStorage]
  Main --> Native[Windows focus + SendInput]
  Main -->|loopback + random session token| Python[FastAPI child]
  Python --> DB[(SQLite / migrations)]
  Python --> Whisper[faster-whisper / Small / VAD]
  Main -->|explicit cloud selection only| Cloud[Speech and enhancement adapters]
  Main -->|optional loopback| Ollama[Ollama]
```

## Boundaries
- Renderer gets a fixed request API; no Node, shell, filesystem, keys or service token.
- Python binds an OS-assigned loopback port, announces it on stdout, and requires a 256-bit random token on every request. Electron starts and terminates the process.
- Audio uses bounded WAV payloads. Recordings remain in memory; retry retains only the latest failed recording until discard, success or shutdown.
- Inference is serialized in a worker thread. Cancellation discards stale output; native CTranslate2 calls cannot be preempted safely in-thread.
- Models are explicitly downloaded, never on transcription. GPU errors retry CPU INT8. Small is the default; Medium is optional.
- SQLite uses WAL, migrations and parameterized queries. Credentials are encrypted separately with Electron safeStorage; unsafe storage is refused.
- Clipboard insertion captures the foreground HWND before recording. It verifies focus before sending Ctrl+V and restores clipboard text only if no newer clipboard write occurred. For a rich clipboard, short single-line results use direct Unicode input. Recognized terminals and multiline text require manual paste.

## State machine
IDLE / COMPLETED / FAILED / CANCELLED → INITIALIZING → RECORDING → STOPPING → TRANSCRIBING → ENHANCING (optional) → INSERTING (optional) → COMPLETED. Active operations may cancel or fail. RETRYING resumes TRANSCRIBING using retained audio. Session IDs reject late results.

## Delivery
Electron Builder NSIS installer with a separately prepared Python runtime copied as resources. Models live in user data, outside the installer. First release is unsigned. Live hardware, application compatibility and long-session acceptance are recorded separately from automated tests.
