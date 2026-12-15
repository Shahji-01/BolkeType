# BolKe Type

Privacy-first Windows voice dictation built with Electron, React, TypeScript and a local faster-whisper service. Hold a shortcut in a text field and release to type. Local Whisper Small is the default; cloud providers and AI rewriting are optional.

This repository uses [OpenSpec](https://openspec.dev/) to track the [desktop build](openspec/changes/build-gupshup-likho/tasks.md), [website](openspec/changes/redesign-desktop-and-landing/tasks.md), [push-to-talk](openspec/changes/add-push-to-talk/tasks.md) and [Byte companion](openspec/changes/add-byte-companion/tasks.md). See [project status](PROJECT_STATUS.md) for test results and remaining work.

**Starting from a clone?** Follow [Develop on Windows](#develop-on-windows). The installer, local website build and speech models are generated or downloaded separately.

See the [voice workspace guide](docs/STUDIO.md) for hands-free Byte chat, Studio personalization, semantic note search, developer tools and Pocket pairing.

## New in 0.15.0

Start **Hands-free** in Byte to continue a conversation while working in other apps. Say “end the conversation” or use the tray menu to stop. Quiet speech gets a boost before transcription.

## Desktop features

Choose **Settings → General → Desktop companion** to try Switch, Dot or Byte. **Studio → Personalize** offers opt-in live typing for compatible native Windows fields, correction learning and idle memory release. See [Live typing](docs/STUDIO.md#live-typing) before enabling it.

New users can choose **Check my setup** to check microphone access, select local weights and an English Byte voice, and resolve conflicting shortcuts. Live text now updates during continuous speech.\n\nOn Home, click **Accuracy** to switch to **Fast**. This preloads local Whisper weights and processes phrases during pauses. Choose **Auto per phrase** when switching languages between phrases. In **Studio → Personalize**, try Writing Twin, Indian currency formatting, direct Unicode typing rules and live captions beside Byte. See [the everyday dictation guide](docs/STUDIO.md#everyday-dictation) for setup and limitations.

## Support and feedback

BolKe Type is free to use. Optional one-time contributions include coffee for Byte (₹71), pizza (₹299), development support (₹499), sponsorship (₹1,111) or an amount you choose. Contributions do not unlock features.

Use **Support & feedback** in the desktop sidebar or **Support** on the landing page. Share feedback, ask a question, request a custom workflow or report a bug. You can also [draft a GitHub issue](https://github.com/Shahji-01/GupShup-Liko/issues/new). Leave out private content. Review the draft before posting.

See [support setup](docs/SUPPORT.md) to configure a public payee or contact email.

## Try the Windows build

Open `release/0.15.0/win-unpacked/BolKe Type.exe` to try the app. Quit any earlier version from the tray first. Read the [release notes](docs/RELEASE_NOTES.md) for first-run instructions, verification and known limits.

In **Settings → Shortcuts & insertion**, click the shortcut you want to change, press the combination together, release it and choose **Save settings**. Press **Esc** to cancel or use **×** to clear the optional extra push-to-talk shortcut. Setup uses the same controls.

Enable **Settings → General → Show Byte** or choose **Show Byte** from the tray. Hold Byte for about 0.3 seconds, wait for the orange light, speak and release to transcribe. Drag immediately to move it. Double-click to open the app. Right-click for size, position reset, settings, hide or quit. Size and position are saved locally.

Hover for a wink or tap for hearts. To make an offline demo, run `node scripts/byte-playground.mjs` and open `release/Meet-Byte.html`. The demo simulates dictation without microphone access.

[Preview Byte’s six expressions](docs/previews/byte.png)

![BolKe Type home screen](docs/home-light.png)

The screenshot uses sample dictations.

## Writing Studio

[Open the Studio guide](docs/STUDIO.md) for live previews, Magic Rewrite, local meeting notes, voice routines, encrypted note transfer and the VS Code extension.

## Talk to Byte

Version 0.8 adds [chained commands, voice interruption, speech profiles and private follow-ups](docs/BYTE.md). Try “Google kholo phir YouTube kholo” or “Create a Python file called demo, then rename it to sample.py”.

Choose **Byte** in the sidebar or right-click the companion and choose **Talk to Byte**. Hold **Ctrl+Shift+B** for Chat or **Ctrl+Shift+A** for Actions. Release to process. Set different combinations in **Settings → Byte** and save. See the [Byte guide](docs/BYTE.md) for voice, model setup, action examples and delivery options.

## Landing page

Open `release/website/index.html` directly in a browser. The [desktop](docs/previews/website-1440.png) and [mobile](docs/previews/website-390.png) previews show the initial page. The mode demo processes sample text locally using the same editing rules as the app.

Run `.\.venv\Scripts\python.exe scripts/package-vscode.py` and `npm.cmd run site:build` after packaging Windows, then `npm.cmd run site:test` with Chrome installed. The output folder includes the installer, checksum, visual assets and fonts. See [site development](docs/DEVELOPMENT.md#landing-page).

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

On first run, allow the microphone, select an input, explicitly download Small, choose a mode and configure the shortcut. Click a text field, hold **Ctrl+Shift+Space** while speaking and release to transcribe. You can also hold **Hold to talk** on Home. **Ctrl+Shift+Space** defaults to hold. For toggle mode, select **Settings → Shortcuts & insertion → Main shortcut behavior → Press to start and stop** and save. **General → Dictation sounds** lets you preview or mute cues. Byte replaces the floating panel when enabled. **Escape** cancels. Dictation defaults to three minutes per recording. Studio can extend local-only dictation to ten minutes. New profiles insert automatically in supported fields. Existing preferences stay intact. Choose **Home → After transcription** to switch between automatic insertion, preview and copy. If focus changes, return to the intended field and press **Ctrl+Alt+Shift+V**. Use Copy for multiline text or terminals.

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

The NSIS installer is written to `release/0.15.0/BolKe-Type-Setup-0.15.0.exe`. The installer includes Python and the tested NVIDIA cuBLAS libraries. If CUDA cannot load, Whisper retries on CPU. Whisper model weights are downloaded separately. The build is unsigned. User data lives in the Windows user's application data folder and survives upgrades/uninstall.

## Privacy and scope

No accounts, telemetry or default cloud uploads. Audio stays in memory by default. Optional encrypted recovery retains interrupted local dictations. See [Studio](docs/STUDIO.md) for controls and limits. Local history can be disabled, expired, deleted or exported. Provider keys use Windows DPAPI through Electron safeStorage, separate from SQLite. Local-only mode blocks cloud operations; explicit model downloads still use the network.

Both modes finalize after recording stops. Optional local previews show recent speech during recording. Native paste is best effort with focus checks and manual fallback. Real microphone quality, broad app compatibility and long-session testing require the acceptance workflow, not just automated mocks.

Read [architecture](docs/ARCHITECTURE.md), [security](docs/SECURITY.md), [privacy](docs/PRIVACY.md), [provider references](docs/PROVIDERS.md), [testing](docs/TESTING.md), and [troubleshooting](docs/TROUBLESHOOTING.md).
