## ADDED Requirements

### Requirement: Local dictation boundaries

The application SHALL skip history and recovery for private dictation and check manual recording exclusions before microphone activation.

#### Scenario: Excluded foreground app

- **WHEN** the captured executable matches an exclusion
- **THEN** the app reports the exclusion without opening the dictation microphone

#### Scenario: Existing settings

- **WHEN** the app loads settings without the new fields
- **THEN** extended recording, private dictation, title matching and caret placement remain off

### Requirement: Conversation isolation

Byte SHALL use local transcription and local Ollama for hands-free conversation, answer in English and bypass actions.

#### Scenario: Command phrased as speech

- **WHEN** a conversation utterance requests an external action
- **THEN** Byte sends it to the conversation model without invoking the action dispatcher

### Requirement: Direct transfer

Studio and Pocket SHALL require mutual verification before accepting transfers and treat incoming data only as content.

#### Scenario: Confirmed pairing

- **WHEN** the user verifies the same fingerprint code on both devices
- **THEN** the user can send text or a short clip for local review

### Requirement: Local writing controls

The application SHALL let users prepare prompts and search saved notes locally.

#### Scenario: Missing embedding model

- **WHEN** local embeddings are unavailable
- **THEN** Studio identifies keyword fallback and returns matching saved notes
