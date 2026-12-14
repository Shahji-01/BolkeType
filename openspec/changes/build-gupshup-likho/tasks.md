## 0. Specification and architecture
- [x] 0.1 Inspect environment and document architecture, security, privacy and decisions.
- [x] 0.2 Initialize OpenSpec and validate all capability specifications.

## 1. Desktop foundation
- [x] 1.1 Build secure Electron main/preload, React shell and typed contracts.
- [x] 1.2 Implement tray, configurable shortcuts, startup preferences and floating recorder.
- [x] 1.3 Implement authenticated Python lifecycle and SQLite migrations.

## 2. Speech and recording
- [x] 2.1 Implement explicit model downloads, status, removal and unload.
- [x] 2.2 Implement local Whisper, VAD, multilingual options and CPU fallback.
- [x] 2.3 Implement microphone selection/testing, WAV capture, state machine, cancellation and retry.
- [x] 2.4 Implement independent OpenAI, Deepgram and Groq speech adapters.

## 3. Enhancement and insertion
- [x] 3.1 Implement four modes, custom prompts, vocabulary, raw fallback and semantic checks.
- [x] 3.2 Implement OpenAI, Anthropic, Gemini, xAI, DeepSeek and Ollama adapters.
- [x] 3.3 Implement guarded native insertion, preview, manual copy and clipboard restoration.

## 4. Application features
- [x] 4.1 Implement home, history search/filter/edit/delete and vocabulary import/export.
- [x] 4.2 Implement providers, secure credentials, connection tests and usage estimates/limits.
- [x] 4.3 Implement settings, privacy controls, diagnostics and guided onboarding.

## 5. Validation and delivery
- [x] 5.1 Run TypeScript, lint, Python checks and meaningful automated tests.
- [x] 5.2 Run Electron E2E and inspect rendered application.
- [x] 5.3 Build Windows installer and test packaged launch/shutdown.
- [x] 5.4 Add benchmark utility, development/release/troubleshooting docs and acceptance matrix.
- [x] 5.5 Verify shortcut-driven insertion using synthetic audio in isolated VS Code and Chrome windows.
- [ ] 5.6 Complete long-session profiling and independent security review.
- [ ] 5.7 Verify a physical microphone with manually reviewed English, Hindi and Hinglish recordings.
- [ ] 5.8 Verify live provider requests using user-configured credentials and models.
- [ ] 5.9 Test fresh installation, upgrade and uninstall on a separate Windows machine.
