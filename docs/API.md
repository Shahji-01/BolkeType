# Application contracts

The renderer calls only `window.gupshup.request(action, data)` and subscribes to typed events. All allowed operations and Zod payload schemas are in `packages/shared/contracts.ts`; unknown operations and fields fail. Main verifies the top-level sender frame and application URL.

The internal Python API is `POST /rpc` with `{action, data}` and `Authorization: Bearer <per-launch token>`. It is bound to an OS-assigned loopback port. It has no public documentation endpoint or CORS support. Renderer code never learns the URL or token.

Core operations: `settings.get/save`, `history.list/add/edit/delete`, `vocabulary.list/save/delete`, `usage.list/add`, `model.download/remove/unload`, `transcribe`, `health`, `data.export`. Native operations are main-only. Payloads are limited to 34 MB internally and WAV inputs to 24 MB / 180 seconds. User-selected arbitrary paths and shell operations are not accepted.

Cloud adapters are separate speech/enhancement interfaces. Models are selected in Providers; enhancement model IDs are discovered through explicit connection tests. Request retries are bounded to two retries for HTTP 429/503. Network/timeout failures return actionable errors; unknown responses do not become transcripts.

Home calls `record.press` and `record.release` for a button hold. The main process handles the global shortcut separately. The snapshot has an optional `hold` source during startup and recording. Only Electron main can call `native.wait-release`, which reports whether any key in the configured combination is up. The overlay can call `overlay.dismiss` to close an inactive result without waiting on the speech service.
