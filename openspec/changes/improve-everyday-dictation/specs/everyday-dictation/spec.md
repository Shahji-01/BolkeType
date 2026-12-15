## ADDED Requirements

### Requirement: Process local speech at pauses
The app SHALL allow optional local phrase decoding while recording and preserve the final recording as the source of truth.

#### Scenario: Speech resumes after a pause
- **WHEN** the final recording matches the previously decoded audio and contains additional speech
- **THEN** transcribe the remaining audio and append it to the earlier text

#### Scenario: Stale audio
- **WHEN** the recorded prefix differs from the cached prefix
- **THEN** discard the proposed combination and decode the complete file

### Requirement: Protect the insertion target
The app SHALL block insertion into a detected password field or a different known native focus target.

#### Scenario: The active child field changes
- **WHEN** the native field changes inside the same foreground window
- **THEN** keep the transcript available without typing it

### Requirement: Personalize with consent
The app SHALL store only editable writing preferences from a supplied sample and present each personalized rewrite for review.

#### Scenario: Private session
- **WHEN** private dictation is selected
- **THEN** skip both personal rewriting and provisional captions next to Byte

### Requirement: Multilingual speech
The app SHALL support local language choice, detection per phrase and optional Indian currency formatting.

#### Scenario: A rupee amount is recognized
- **WHEN** the user enables currency formatting and dictates two lakh rupees
- **THEN** render ₹2,00,000

### Requirement: Keep the caret visible
Byte SHALL move aside when an available native caret is near the companion and avoidance is enabled.

#### Scenario: User drags Byte
- **WHEN** the user manually repositions Byte during avoidance
- **THEN** respect the new position when recording ends
