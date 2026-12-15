## ADDED Requirements

### Requirement: Persist the selected companion
The desktop SHALL let the user select Byte, Switch or Dot with shared voice and drag controls.

#### Scenario: Switch styles without reopening the app
- **WHEN** the user selects Dot or Switch in Settings or the tray companion's menu
- **THEN** update the visible artwork and expressions, retain display size and restore the choice on restart

### Requirement: Guard live text
The app SHALL restrict opt-in live typing to recognized local edit controls with a verified process, focus and caret.

#### Scenario: Caret moves or a correction changes earlier text
- **WHEN** an update no longer matches the cursor or previous prefix
- **THEN** stop appending and keep the full result for user review without retrying blindly

### Requirement: Refine local dictation
The app SHALL handle dates and times corrected mid-sentence and support learning joined spelling edits when enabled.

#### Scenario: User joins a technical term
- **WHEN** the user changes git hub to GitHub and uses Copy outside a private session with learning enabled
- **THEN** store a local vocabulary entry if none already exists

### Requirement: Recover gracefully
The desktop SHALL stop capture on renderer interruption and preserve any encrypted recovery checkpoint.

#### Scenario: Renderer stops
- **WHEN** the primary renderer exits unexpectedly while recording
- **THEN** cancel capture and attempt a bounded reload without resuming recording

### Requirement: Hands-free conversation
The desktop SHALL allow continuing local conversation while the Byte page is focused.

#### Scenario: Follow-up
- **WHEN** another turn completes
- **THEN** reset the two-minute inactivity window without clearing conversational context
