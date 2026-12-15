## Context
Byte 0.8 already provides local transcription, task dispatch and explicit send approvals.

## Decisions
- Keep only one speculative local request in flight. Queue final recognition behind the active inference and discard late previews.
- Keep ordinary dictation separate from commands. Use a fixed set of operations for saved routines.
- Record meeting audio in memory and pass sections to local Whisper. Let users save selected text under their Windows account.
- Use manual encrypted transfer files to avoid a hosted account or background synchronization.
- Use exact Windows executable names for styling. Do not inspect browser history.
- Require confirmation for a new selection or display and an explicit accept step for replacement.

## Limits
The preview is a rolling window. UI Automation support depends on the destination control. Speaker labels are entered manually.
