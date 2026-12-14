# Technical decisions

1. **Python 3.12**: already installed and supported by faster-whisper; avoid another global runtime.
2. **SQLite in Python**: standard-library SQLite avoids native Node ABI rebuilds. Electron accesses it over the authenticated service API.
3. **Stop-and-transcribe**: faster-whisper is used for reliable completed recordings, not invented streaming output.
4. **Web Audio WAV capture**: mono PCM with browser sample rate, decoded/resampled in Python by PyAV. Bounded recording length limits memory and upload size.
5. **safeStorage/DPAPI**: encrypted API keys outside the database; no plaintext fallback.
6. **Conservative insertion**: foreground-window verification and clipboard-change detection; rich clipboard data is preserved with direct Unicode input for short text. Multiline results and recognized terminals require manual copy.
7. **Manual provider pricing**: editable rates explicitly labeled estimates; no claim that embedded rates are current. Usage is local accounting, not a provider invoice.
8. **Model memory**: one loaded model; GPU FP16 attempted in auto mode, CPU INT8 on failure; unload supported. No PyTorch dependency.
9. **OpenSpec**: one tracked application change with capability specs and phase tasks; do not mark untested manual gates complete.
10. **Review for possible recognition loops.** After observing a repeated sentence during a test, we added a guard for an eight-word sequence repeated three times or a word count above the greater of 25 and six per second. Keep the original and require review before insertion. Intentional repetitions can also trigger this check.
11. **Two recording gestures.** The toggle and held shortcuts have separate bindings. Electron registers both with Windows. During a shortcut hold, the existing Python service checks only the configured keys every 12 ms and returns on release or after 320 ms for renewal. The main process cancels on a failed check. Escape, stop and release cannot submit the same recording twice.
12. **Closing versus hiding.** Explicit dismissal discards failed audio. A timed hide only gets the popup out of the way, leaving Retry available in the main window. Showing the overlay leaves the current editor focused until the user clicks it.
