## ADDED Requirements
### Requirement: Local inference
The application SHALL default to Whisper Small, require explicit model download, support model status/removal/unload, language selection, VAD and CPU INT8 fallback.
#### Scenario: GPU unavailable
- **WHEN** CUDA model loading or inference fails
- **THEN** transcription retries on CPU and reports the fallback
#### Scenario: Missing model
- **WHEN** dictation uses a model that has not downloaded
- **THEN** the user receives an actionable error and no implicit network download occurs

### Requirement: Speech provider separation
The application SHALL provide independent local, OpenAI, Deepgram and Groq transcription adapters with bounded inputs and sanitized failures.
#### Scenario: Local-only mode
- **WHEN** a cloud speech provider is configured while local-only is enabled
- **THEN** no audio request leaves the machine

### Requirement: Honest recognition
The application SHALL return actual model output, support English/Hindi/automatic detection, avoid translating speech, and provide benchmark tooling without fabricated results.
#### Scenario: Silent recording
- **WHEN** an input has no audible signal
- **THEN** the pipeline reports the input problem rather than inventing transcript text
