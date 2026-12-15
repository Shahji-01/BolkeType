## ADDED Requirements

### Requirement: Provisional local transcription
The app SHALL keep provisional recognition separate from final insertion and history.

#### Scenario: Stop recording
- **WHEN** a user releases a shortcut during a preview request
- **THEN** the final transcript uses the entire recording and stale previews are discarded

### Requirement: Local editing
Studio SHALL use local Ollama for AI writing and require review for style changes.

#### Scenario: No local model
- **WHEN** no local model is configured
- **THEN** Studio reports the missing configuration without sending text to a cloud provider

### Requirement: Approved meeting transcription
Studio SHALL require consent before recording and store notes only when explicitly saved.

#### Scenario: Save a transcript
- **WHEN** a user saves meeting notes
- **THEN** the notes are encrypted for the current Windows account

### Requirement: Routine permissions
Every routine SHALL use the existing action permissions and keep messages as drafts.

#### Scenario: Unsupported action
- **WHEN** a routine includes an unsupported step
- **THEN** no steps run

### Requirement: Portable notes
Byte Pocket SHALL let users import and export a passphrase-protected note without contacting a web service.

#### Scenario: Wrong passphrase
- **WHEN** the supplied passphrase is incorrect
- **THEN** the existing note stays untouched
