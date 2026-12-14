## ADDED Requirements
### Requirement: Recording lifecycle
The application SHALL support toggle recording, visible duration/input level, cancellation, retry of failed audio, and reject duplicate sessions and stale results.
#### Scenario: Cancel processing
- **WHEN** a user cancels while inference is active
- **THEN** its late result is not inserted or saved and recording resources are released
#### Scenario: Retry failed transcription
- **WHEN** a request fails and the user selects Retry
- **THEN** the latest retained audio is submitted once without recording again

### Requirement: Desktop controls
The application SHALL provide configurable conflict-checked shortcuts, a tray, microphone selection, a non-focus-stealing floating status window and graceful service shutdown.
#### Scenario: Shortcut conflict
- **WHEN** a requested shortcut cannot register
- **THEN** the previous working bindings remain and the user receives an error

### Requirement: Safe insertion
The application SHALL capture the target before recording, verify it before paste, preserve Unicode, never synthesize Enter, offer preview/copy and avoid overwriting a newer clipboard change.
#### Scenario: Target closes
- **WHEN** the recorded destination window is no longer valid
- **THEN** the transcript remains available for manual copy and no other application receives input
