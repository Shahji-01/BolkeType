# Troubleshooting

## Byte hears me but does not answer

Try typing a question in Byte. If local chat also fails, open Ollama and run `ollama list` in PowerShell. Choose an installed model in Byte settings and save. Whisper handles speech recognition separately, so successful dictation alone does not confirm that chat is ready.

If a typed question works, check the microphone level in Settings → General. Start Hands-free again, speak a short question and pause. To keep talking in another app, enable background conversation. If a written answer appears without sound, check spoken replies, the selected voice and Windows audio output.

**No microphone input:** enable microphone access in Windows Privacy & security, then use Settings → Find microphones and Test input level. A removed device must be reselected. Retry never reconstructs a recording that failed before capture.

**Model not downloaded:** select Small and explicitly choose Download model. The UI reports completed files; model.bin is large, so progress can remain on one file for several minutes. Retry resumes cached downloads. Remove model clears its files; unloading only frees memory.

**CUDA does not load:** use CPU mode. The Windows build includes cuBLAS 12 and CTranslate2’s cuDNN library. An NVIDIA driver supporting CUDA 12 is required for GPU acceleration. No global CUDA installation is performed automatically. GPU failures fall back to CPU INT8. Unload to retry GPU initialization after repairing runtimes.

**Service unavailable:** Diagnostics → Restart local service. For source development, ensure the workspace `.venv` has the locked dependencies. Do not run an unauthenticated service on a public interface. Closing/quitting the app terminates its engine; a parent watcher also exits after a main-process crash.

**Text did not paste:** first place your cursor in the destination and start with the global shortcut. Main-window recording has no external destination. If focus cannot be verified, use Copy and paste manually. When preserving rich clipboard content, short single-line results use direct Unicode input. Recognized terminals and multiline results require manual copy. Elevated apps can reject input. Never assume a successful input dispatch proves the target accepted text.

**Shortcut unavailable:** open Settings → Shortcuts & insertion, choose available keys, then Save settings. The app can still record from the Home button if another program owns one of its shortcuts. Quit older BolKe Type builds from the system tray before running a newer one. Escape is reserved while recording/processing. Hold Ctrl+Alt+Space for push-to-talk. Ctrl+Shift+Space starts and stops hands-free recording.

**Floating failure message** — Press ×, Close or Escape to discard the failed audio. The message also hides on its own after eight seconds and keeps Retry in the main window. On an older build, open BolKe Type from the system tray to hide the popup, then choose Quit in the tray menu before launching the updated version.

**Cloud request blocked:** explicitly disable local-only mode, save a key in Providers, test the connection and select an available model. Cloud transcription and enhancement are separate choices. Configure rates if using a nonzero estimated monthly limit.

**Enhancement warning:** the raw transcript is retained and shown. Technical identifiers/numbers changed by the model trigger fallback. Disable enhancement for faithful dictation.

**Unsigned installer warning:** this personal build has no signing certificate. Distribution signing remains a release task; no claim of a signed commercial release is made.
