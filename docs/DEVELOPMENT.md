# Development

Windows prerequisites: Node 24+, Python 3.12, npm.cmd (PowerShell may block npm.ps1). The locked Windows environment includes NVIDIA cuBLAS 12 and CTranslate2. Successful GPU inference also requires a compatible NVIDIA driver. CPU INT8 works without them.

Install: `npm.cmd install`, then `python -m venv .venv`, then `.venv\Scripts\python.exe -m pip install -r services/ai-engine/requirements-lock.txt`.

Run: `npm.cmd run dev`. Build: `npm.cmd run build`. Tests: `npm.cmd test`, `.venv\Scripts\python.exe -m pytest services/ai-engine/tests`, `npm.cmd run test:e2e`. OpenSpec: `npm.cmd run spec -- validate --all --strict`.

The OpenSpec change in openspec/changes/build-gupshup-likho is the implementation checklist. Do not archive it until its acceptance gates have actually passed. See PROJECT_STATUS.md for measured progress and outstanding acceptance.

## Landing page

Source is under `apps/website`. The build in `scripts/build-site.mjs` bundles the shared local editing function into a browser script and copies the offline assets, font licenses and unsigned installer. It creates a SHA-256 file beside the installer and copies it to the site. After `npm.cmd run dist:win`, package the helper with `.\.venv\Scripts\python.exe scripts/package-vscode.py` and run `npm.cmd run site:build`. Open `release/website/index.html` directly. To host later, serve the contents of that folder from a static host that accepts a roughly 657 MiB executable. No backend or external font service is required.

`npm.cmd run site:test` launches headless Chrome to verify the local build and writes desktop and mobile captures to `docs/previews`. The sample on the site never opens a microphone. Use `node scripts/preview-desktop.mjs` after building the desktop to regenerate the sample screenshots with illustrative history. `node scripts/render-brand.mjs` regenerates the waveform and icon assets. Both scripts use local Chrome.

The design draws on the visual references [MindCloud](https://mindcloud.co/) and [ToDesktop](https://www.todesktop.com/). The waveform, mark and product illustrations were made for BolKe Type.
