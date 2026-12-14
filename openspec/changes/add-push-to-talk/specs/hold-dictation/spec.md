## ADDED Requirements

### Requirement: Hold to dictate
The desktop SHALL allow a configurable global shortcut or a held Home button to record until release alongside the toggle shortcut.

#### Scenario: Release during recording
- **WHEN** the user releases a held shortcut during recording
- **THEN** the current recording stops and enters transcription once

#### Scenario: Quick press
- **WHEN** the hold ends before capture starts
- **THEN** the session is cancelled without leaving the microphone open

### Requirement: Dismiss failed recordings
A failed popup SHALL close on explicit dismissal and hide automatically when unattended.

#### Scenario: Closing an error
- **WHEN** a user closes a failed recording with the popup close button
- **THEN** the popup disappears and the main app remains available for the next recording

### Requirement: Configurable recording feedback
Users SHALL be able to select hold or toggle behavior for the main shortcut and mute dictation tones independently of the display.

#### Scenario: Switching companions during capture
- **WHEN** the user turns Byte on or off during a background keyboard recording
- **THEN** feedback moves between Byte and the floating panel without stopping that recording

#### Scenario: Muted recording
- **WHEN** dictation sounds are disabled and saved
- **THEN** recording transitions remain visible without playing tones

### Requirement: Shortcut capture
All shortcut controls in onboarding and Settings SHALL accept key presses and display the captured combination.

#### Scenario: Capture a binding
- **WHEN** the user activates a shortcut control and presses a valid combination
- **THEN** the app updates the draft without invoking its global actions and applies the binding on save

#### Scenario: Cancel capture
- **WHEN** the user presses Escape or moves focus away before completing the combination
- **THEN** the prior binding remains intact and the app restores global shortcuts
