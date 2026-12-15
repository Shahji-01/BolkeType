## ADDED Requirements

### Requirement: Private recovery
Local dictation SHALL persist recovery audio only with opt-in Windows encryption.

#### Scenario: Recording interrupted
- **WHEN** an interrupted recording has a valid checkpoint
- **THEN** the user can request local transcription for review without pasting or sending it

#### Scenario: Normal end
- **WHEN** the user cancels or dictation succeeds
- **THEN** the active checkpoint is removed

### Requirement: Review and restore
The app SHALL separate provisional speech from final text and allow review of saved edits.

#### Scenario: Review required
- **WHEN** confidence review is enabled and a date or amount is detected
- **THEN** the app previews the text and defers automatic insertion

#### Scenario: Voice editing
- **WHEN** a spoken replacement has multiple matches
- **THEN** the editor declines the ambiguous request

### Requirement: Meeting consent
Studio SHALL require consent before opening either meeting input.

#### Scenario: Change input
- **WHEN** the user selects a second input
- **THEN** the consent checkbox resets

### Requirement: Pocket audio
Pocket SHALL encrypt exported audio with a user-provided passphrase.

#### Scenario: Wrong passphrase
- **WHEN** decryption fails
- **THEN** Studio leaves the source unchanged

### Requirement: Default dictation delivery
The desktop SHALL default new profiles to automatic insertion while preserving existing preferences and target checks.

#### Scenario: First dictation
- **WHEN** a new user dictates into a supported focused field and no review is required
- **THEN** the transcript is inserted without an extra confirmation or sending the message

#### Scenario: Existing preference
- **WHEN** a profile loads with preview or copy selected
- **THEN** the app retains that behavior and offers a selector on Home

#### Scenario: Protected rewrite
- **WHEN** enhancement alters a protected identifier
- **THEN** the app presents the original for review without automatic insertion
