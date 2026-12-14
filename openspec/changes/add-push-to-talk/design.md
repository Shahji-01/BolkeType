## Context
The global shortcut callback starts on press. The local Windows service can check the configured chord while a recording is held.

## Goals / Non-Goals
Keep normal toggle recording, privacy policies and existing profiles. The optional mascot is a separate design question.

## Decisions
Scope release events to the recording session and input source. Cancel a release during startup. Bind a dedicated close action directly in Electron. Hide unattended failure notices while keeping retry in the main window.

## Risks / Trade-offs
- Shortcut collisions must leave unrelated bindings usable.
- Repeated key events and delayed releases must never start another recording.
- A lost input or service must stop capture.
