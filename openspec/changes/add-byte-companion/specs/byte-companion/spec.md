## ADDED Requirements

### Requirement: Interactive companion
Byte SHALL be optional, draggable and resizable and reflect the actual recorder state.

#### Scenario: Hold to dictate
- **WHEN** a user holds Byte and releases after recording starts
- **THEN** recording stops and the companion shows processing followed by the result state

#### Scenario: Move without recording
- **WHEN** a user drags Byte before the hold delay
- **THEN** Byte moves without activating the microphone

#### Scenario: Privacy
- **WHEN** Byte requests application data
- **THEN** the main process rejects access to credentials, history, transcripts and microphone streams

### Requirement: Playful reactions
Byte SHALL preserve recorder feedback while reacting to idle pointer gestures and respect reduced motion.

#### Scenario: Quick interaction
- **WHEN** the pointer lingers over idle Byte or briefly taps the companion
- **THEN** Byte winks or displays hearts respectively without starting a recording

#### Scenario: Drag and release
- **WHEN** the user moves and releases Byte
- **THEN** Byte responds to the drag velocity and settles on release while reduced motion disables the tilt and bounce
