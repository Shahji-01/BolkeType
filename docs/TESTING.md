# Verification

For optional local Byte integration tests, close other test instances and run `node scripts/byte-local-check.mjs --vision` after packaging. Set `BYTE_TEST_MODEL` to an installed local Ollama vision model if you do not use `byte-gemma:latest`. Omit `--vision` for a text-only model. The test substitutes a project screenshot and a temporary Documents directory. It checks both refusal and approval before using the sample image.

Run TypeScript unit tests with `npm.cmd test`; run Python integration tests with `.venv\Scripts\python.exe -m pytest services/ai-engine/tests -q`. The Python suite opens local event-loop sockets; restrictive Windows sandboxes may require running it outside the sandbox.

`npm.cmd run build` checks strict TypeScript and builds both renderer and secure main/preload bundles. `npm.cmd run lint` and `.venv\Scripts\python.exe -m ruff check services/ai-engine scripts` check source. `npm.cmd run spec -- validate --all --strict` validates OpenSpec artifacts.

`npm.cmd run test:e2e` launches the actual Electron application with isolated data under `.local/`, covers onboarding, settings, vocabulary, service restart and IPC isolation. It takes a screenshot in `test-results/`. GUI execution must be allowed. It does not use paid APIs or record a physical microphone.

## Recognition benchmark
Copy `docs/benchmark-manifest.example.json` next to real English/Hindi/Hinglish WAV recordings and replace every reference with a manually verified transcript. Do not treat the example references as real results. Recordings must be at most 180 seconds.

Run `.venv\Scripts\python.exe scripts/benchmark.py path/to/manifest.json --model-dir path/to/models --models small medium --output .local/results.json` after explicitly downloading both models. This scores identical files using WER, CER, latency, real-time factor, sampled peak process RAM and technical-term recall. Medium may exceed practical GPU capacity and fall back to CPU. Cold model load is included in end-to-end latency. NVIDIA NVML samples total VRAM across the first GPU, including other apps. A null reading means unavailable. Use `--repeat 20` for repeated runs.

For cloud comparison, process the same recordings with a selected provider and save `{ "recording-id": { "text": "actual output", "latency": 1.2, "provider": "provider/model" } }` in a JSON file. Pass `--hypotheses` to score those measured outputs against the same manifest. Never fabricate hypotheses or timing.

Use the following commands for testing with synthetic English speech. The fixture exercises microphone capture through Chromium’s virtual device. The first model run downloads Small. The packaged suite uses Tiny for a separate download/removal test and the existing Small model for recognition. The interactive tests focus only isolated test documents. Run them on an unlocked desktop and avoid typing during the test.

```powershell
.\scripts\create-speech-fixture.ps1
.\.venv\Scripts\python.exe scripts/model-smoke.py
.\.venv\Scripts\python.exe scripts/benchmark.py scripts/synthetic-manifest.json --repeat 20 --output .local/synthetic-metrics.json
npm.cmd run test:packaged -- --windows-apps --download-model
```

The synthetic fixture does not establish recognition accuracy on human speech. The default desktop tests skip network operations and the external editor checks. VS Code and Chrome need to be installed for the interactive suite.

## Manual release acceptance
- Actual microphone permission, device disconnect/reconnect and cancellation while recording.
- English, Hindi and Hinglish speech, including numbers, paths and technical identifiers.
- Global shortcut insertion into VS Code, Chrome text areas, WhatsApp, Word and terminals; Unicode/newlines; app switching and target closure.
- Clipboard rich data, clipboard changes during processing and elevated target fallback.
- Fresh-machine installation, upgrade/uninstall, optional CUDA runtime and CPU-only operation.
- Long-session memory/GPU profiling, recovery after forced engine termination and code signing.
- Live provider authentication/model access, network outages and account-side limits.

Only executed checks should be marked passed in PROJECT_STATUS.md.

## Push-to-talk and the failure popup

Run `npm.cmd run test:e2e -- --grep "held button"` after a build with Small and the synthetic WAV fixture available. A generated silent recording exercises release outside the button, dismissal by × and Close, and automatic hiding with retained Retry. Use the packaged Windows suite above to check push-to-talk in an isolated Chrome text area and toggle recording in a temporary VS Code file. These tests use Ctrl+Shift+F8 for hold and Ctrl+Shift+F9 for toggle. Leave the test windows focused while they run.

Manual checks include a brief tap during startup, Escape while holding, lock or suspend, key rebinding and disabling the held shortcut by clearing its field.
