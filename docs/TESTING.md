# Verification

## Hands-free regression tests

Run `powershell.exe -File scripts/create-speech-fixture.ps1` to synthesize test clips. With Whisper Small available in the model-validation profile, run `npm.cmd run test:e2e -- handsFree.spec.ts` for spoken exit. With local byte-gemma and Mira installed, set `$env:GUPSHUP_LOCAL_CHAT_TEST='1'` and run `npm.cmd run test:e2e -- conversation.spec.ts`. This test attenuates the question, hides the window, checks the answer and playback start, and waits for listening to resume.

## Windows 0.14.0 RC20 local preview

Run the Playwright tests with `GUPSHUP_PACKAGED_EXE` pointing to the unpacked executable in the rc20 folder. Use the synthetic WAV fixture and local Whisper Small model for audio cases. Leave external editor tests disabled on an occupied desktop.

- Checked onboarding, settings search and draft retention, shortcut capture, Switch and Dot, Byte captions, silent input, fresh recording after silence, timeout, tray restoration and encrypted recovery. The CUDA microphone pipeline test checks transcription, saved history count and cancellation.
- With the window hidden and no model loaded, a 12-second sample reported 0.06% normalized CPU use, 204 MiB of unique resident memory and 576 MiB summed working sets. The latter can count shared pages multiple times. These figures exclude a loaded Whisper model.
- In preview mode after a pause, release to completion took 27 and 34 ms with fast mode, live preview and warmup enabled together. The matching runs with all three off took 1990 and 1939 ms. These are individual synthetic samples. Punctuation varied between runs. No external editor insertion time is included.
- With `GUPSHUP_SPOKEN_TAIL=1`, three packaged runs completed in 604, 640 and 421 ms after release. All retained the expected second phrase. Two exceeded the 500 ms target.
- Before public distribution, choose a new release version, sign the executable and installer, verify fresh install and upgrade on a clean Windows machine, check hardware microphones and measure end-to-end insertion in focused editors. Regenerate checksums after signing.

## Companion and recovery checks

Run `npm.cmd run test:packaged -- companions.spec.ts caption.spec.ts restart.spec.ts`. The restart test interrupts only the renderer in its temporary test profile. It requires the synthetic microphone fixture and downloaded Small model. Verify the encrypted file survives and the recorder returns to Cancelled. The companion check uses simulated microphone levels and verifies the selected companion survives a restart.

Run `.venv/Scripts/python.exe -m pytest services/ai-engine/tests/test_live.py` for the native control check. It uses a hidden Windows Edit control with a simulated foreground report. For a manual check, use a blank standard Windows edit field, select local Fast dictation with automatic insertion and turn on live typing. Pause between phrases. Change the caret after the first phrase and verify the next phrase stays in preview. No automatic typing should occur in a recognized password field.

## Release latency

To measure release near the end of active speech, set `$env:GUPSHUP_SPOKEN_TAIL = "1"` before running the speed test below. This variant uses the full synthetic sentence with automatic language detection and stops near 8.1, 8.4 and 8.7 seconds. Clear the flag with `Remove-Item Env:GUPSHUP_SPOKEN_TAIL` for the pause test.

Run `npm.cmd run test:e2e -- draft-fields.spec.ts` for a headless check of formatted mixed-language text in five local Chromium field types. It uses browser input and cannot verify global shortcuts or Windows input dispatch.

Run `npm.cmd run test:packaged -- speed.spec.ts` with the English fixture and Small model below. The test feeds 3.65 seconds of fixture audio followed by silence and stops at approximately 4.2 and 8.4 seconds. It measures elapsed wall time from requesting Stop to the completed transcript in preview mode. The setup check selects the installed Small model and enables preloading. The runs share warm weights. The test also checks that provisional text appears before Stop. No measurement here includes physical key release, clipboard delivery or editor rendering.

For an isolated editor test, close other copies and leave the keyboard and mouse idle. Set `$env:GUPSHUP_DIRECT_TEST = "1"` in PowerShell for direct typing. Run `npm.cmd run test:packaged -- --windows-apps windows-apps.spec.ts`. Unset that variable to test ordinary paste. If Windows denies foreground focus, the test deliberately stops before issuing the shortcut. The output verifies editor contents when focus is available. Chrome checks self-contained input, textarea and editable HTML fixtures. These cannot validate vendor-specific keyboard handlers. The Word check uses an unsaved, isolated document. Cursor requires a local installation. Verify real Gmail, ChatGPT, WhatsApp and Discord draft fields separately without sending.

## Voice workspace checks

After packaging, run `npm.cmd run site:build`, `npm.cmd run site:test`, `node scripts/test-pair.mjs` and `node scripts/test-vscode.mjs`. Chrome is required. The VS Code check uses a simulated extension host. The pairing test exercises mutual verification and bounded binary transfer in two local browser contexts.

For the integrated check, use a test computer with Chrome, local Ollama models `nomic-embed-text` and `byte-local:latest`, a Small speech model at `.local/model-validation/models/small` and the English synthetic WAV fixture at `.local/fixture.wav`. Run in PowerShell after quitting other desktop instances.

```powershell
$env:GUPSHUP_PAIR_TEST = "1"
$env:GUPSHUP_LOCAL_CHAT_TEST = "1"
npm.cmd run test:packaged -- --grep "Studio settings"
```

The test opens an isolated Windows profile, uses synthetic microphone input and keeps messaging actions restricted. Verify these additional cases manually before a public release.

1. Pair a phone on a trusted network, compare both codes, transfer a disposable note and disconnect. Confirm a mismatched code cannot cause an automatic transfer.
2. Dictate ten minutes of non-sensitive test material with local-only extended recording. Check the end of the transcript and verify no retained checkpoint after successful processing.
3. Try an excluded application with the wake microphone off. Turn on private dictation for a different app and verify that history, corrections and recovery files remain unchanged.
4. Use a test editor on two displays with different scaling. Check caret placement, pointer fallback and focus-loss handling.
5. Test hands-free English replies to Hindi, Hinglish and English input. Verify focus loss and Escape end the conversation. Use a simulated recipient for separate draft-approval checks and cancel before delivery.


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
