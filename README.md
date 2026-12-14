# GupShup Likho

Privacy-first Windows voice dictation built with Electron, React, TypeScript and a local faster-whisper service. Speak in an app, stop, review, then insert or copy your words. Local Whisper Small is the default; cloud providers and AI rewriting are optional.

This repository uses [OpenSpec](https://openspec.dev/) to track the [desktop build](openspec/changes/build-gupshup-likho/tasks.md), [website](openspec/changes/redesign-desktop-and-landing/tasks.md), [push-to-talk](openspec/changes/add-push-to-talk/tasks.md) and [Byte companion](openspec/changes/add-byte-companion/tasks.md). See [project status](PROJECT_STATUS.md) for test results and remaining work.

**Starting from a clone?** Follow [Develop on Windows](#develop-on-windows). The installer, local website build and speech models are generated or downloaded separately.

## Try the Windows build

Open `release/0.7.0/win-unpacked/GupShup Likho.exe` to try the app. Quit any earlier version from the tray first. Read the [release notes](docs/RELEASE_NOTES.md) for first-run instructions, verification and known limits.

In **Settings → Shortcuts & insertion**, click the shortcut you want to change, press the combination together, release it and choose **Save settings**. Press **Esc** to cancel or use **×** to clear the optional extra push-to-talk shortcut. Setup uses the same controls.

Enable **Settings → General → Show Byte** or choose **Show Byte** from the tray. Hold Byte for about 0.3 seconds, wait for the orange light, speak and release to transcribe. Drag immediately to move it. Double-click to open the app. Right-click for size, position reset, settings, hide or quit. Size and position are saved locally.

Hover for a wink or tap for hearts. To make an offline demo, run `node scripts/byte-playground.mjs` and open `release/Meet-Byte.html`. The demo simulates dictation without microphone access.

[Preview Byte’s six expressions](docs/previews/byte.png)

![GupShup Likho home screen](docs/home-light.png)

The screenshot uses sample dictations.

## Talk to Byte

Choose **Byte** in the sidebar or right-click the companion and choose **Talk to Byte**. Hold **Ctrl+Shift+B** for Chat or **Ctrl+Shift+A** for Actions. Release to process. Set different combinations in **Settings → Byte** and save. See the [Byte guide](docs/BYTE.md) for voice, model setup, action examples and delivery options.

## Landing page

Open `release/website/index.html` directly in a browser. The [desktop](docs/previews/website-1440.png) and [mobile](docs/previews/website-390.png) previews show the initial page. The mode demo processes sample text locally using the same editing rules as the app.

Run `npm.cmd run site:build` after packaging Windows, then `npm.cmd run site:test` with Chrome installed. The output folder includes the installer, checksum, visual assets and fonts. See [site development](docs/DEVELOPMENT.md#landing-page).

## Develop on Windows

Requires Node 24+, Python 3.12 and around 10 GB of free space for dependencies, the build, and model caches.

```powershell
git clone https://github.com/Shahji-01/GupShup-Liko.git
cd GupShup-Liko
npm.cmd ci
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r services/ai-engine/requirements-lock.txt
npm.cmd run dev
```

The `.cmd` suffix avoids PowerShell execution-policy issues with npm.ps1. No global installation or account is required.

On first run, allow the microphone, select an input, explicitly download Small, choose a mode and configure the shortcut. Hold **Ctrl+Alt+Space** while speaking and release to transcribe. You can also hold **Hold to talk** on Home. **Ctrl+Shift+Space** defaults to hold. For toggle mode, select **Settings → Shortcuts & insertion → Main shortcut behavior → Press to start and stop** and save. **General → Dictation sounds** lets you preview or mute cues. Byte replaces the floating panel when enabled. **Escape** cancels. Dictation is limited to three minutes per recording. Preview is the default insertion behavior. Use **Ctrl+Alt+Shift+V** to send the last result to the currently focused app. Use Settings → Shortcuts & insertion to enable automatic paste.

## Verify and package

```powershell
npm.cmd test
.\.venv\Scripts\python.exe -m pytest services/ai-engine/tests -q
npm.cmd run lint
npm.cmd run build
npm.cmd run test:e2e
npm.cmd run spec -- validate --all --strict
.\.venv\Scripts\python.exe scripts/package-engine.py
npm.cmd run dist:win
```

The NSIS installer is written to `release/0.7.0/GupShup-Likho-Setup-0.7.0.exe`. The installer includes Python and the tested NVIDIA cuBLAS libraries. If CUDA cannot load, Whisper retries on CPU. Whisper model weights are downloaded separately. The build is unsigned. User data lives in the Windows user's application data folder and survives upgrades/uninstall.

## Privacy and scope

No accounts, telemetry or default cloud uploads. Audio is memory-only; failed audio can be retried until discarded or exit. Local history can be disabled, expired, deleted or exported. Provider keys use Windows DPAPI through Electron safeStorage, separate from SQLite. Local-only mode blocks cloud operations; explicit model downloads still use the network.

Both toggle and push-to-talk transcribe after recording stops. Live partial transcripts are unavailable. Native paste is best effort with focus checks and manual fallback. Real microphone quality, broad app compatibility and long-session testing require the acceptance workflow, not just automated mocks.

Read [architecture](docs/ARCHITECTURE.md), [security](docs/SECURITY.md), [privacy](docs/PRIVACY.md), [provider references](docs/PROVIDERS.md), [testing](docs/TESTING.md), and [troubleshooting](docs/TROUBLESHOOTING.md).
