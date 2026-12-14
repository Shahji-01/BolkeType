## ADDED Requirements
### Requirement: Modes and preservation
The application SHALL support Verbatim, Clean, Smart and Developer with configurable instructions. Enhancement SHALL preserve intent, language, numbers, names, paths and identifiers and return only the transformed text.
#### Scenario: Verbatim default
- **WHEN** Verbatim is selected without explicit enhancement opt-in
- **THEN** no enhancement provider is called

### Requirement: Provider adapters
The application SHALL support OpenAI, Anthropic, Gemini, xAI, DeepSeek and local Ollama enhancement with model selection, timeouts, bounded retries, cancellation and output limits.
#### Scenario: Enhancement fails
- **WHEN** a provider request errors or output fails preservation checks
- **THEN** the original transcript remains available and is used as the result with a visible warning
