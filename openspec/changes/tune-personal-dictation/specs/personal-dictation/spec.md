## ADDED Requirements

### Requirement: Local speech tuning
The desktop SHALL compare installed models on the same sample, show measured times and separate calibration from saved dictations.

#### Scenario: Calibrate a microphone
- **WHEN** a user records five prompted phrases and applies the results
- **THEN** the draft reflects input levels and word match and no sample appears in history

#### Scenario: Battery use
- **WHEN** battery saving is enabled on battery power
- **THEN** model warmup and provisional previews pause without overwriting preferences

### Requirement: Review local edits
The app SHALL allow a spoken or typed edit request, show both versions and preserve an undo path for accepted drafts.

#### Scenario: Technical Hinglish
- **WHEN** a local translation changes protected numbers or reverses an explicit English tomorrow to today
- **THEN** the app retains the original instead of inserting the changed draft

### Requirement: Spelling suggestions
The app SHALL count repeated spelling edits by distinct dictations in memory outside private sessions.

#### Scenario: Review a preferred spelling
- **WHEN** automatic learning is off and the same correction is copied in three dictations
- **THEN** Byte asks before adding the spelling to Vocabulary

### Requirement: Conversation layout
Byte SHALL keep chat and action controls together and place the input below the conversation.

#### Scenario: Fresh conversation
- **WHEN** a user opens Byte without prior messages
- **THEN** the desktop shows one composer with examples available on demand
