## ADDED Requirements

### Requirement: Reduce release latency
Local Fast mode SHALL reuse completed phrases, provide optional previews during continuous speech and retain a full-width recognition fallback.

#### Scenario: Repetition on short recognition
- **WHEN** shortened recognition reports excessive compression or hits its token budget
- **THEN** retry at normal width without reusing the shortened encoder data

#### Scenario: Latency diagnostics
- **WHEN** a dictation is inserted
- **THEN** display separate final decoding and input dispatch durations

### Requirement: Respect preferred spellings
The app SHALL prioritize user vocabulary over supplied terms and developer aliases and support spoken Hindi punctuation in Smart mode.

#### Scenario: Name in another script
- **WHEN** a saved Hindi spelling is recognized as a whole word
- **THEN** apply its preferred spelling outside Verbatim mode

### Requirement: Configure input by app
The user SHALL be able to select direct typing presets for Windows editors, messaging apps and browsers.

#### Scenario: Toggle one application
- **WHEN** the user toggles one preset
- **THEN** other custom executable names remain configured

### Requirement: Guided local setup
The app SHALL offer a user-initiated check of microphone access, local models, installed voices and shortcut conflicts before sample dictation.

#### Scenario: Existing local model
- **WHEN** compatible weights are installed and the user accepts the recommendations
- **THEN** use an installed model without another download and proceed to sample dictation
