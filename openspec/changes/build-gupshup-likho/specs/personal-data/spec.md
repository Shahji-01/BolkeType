## ADDED Requirements
### Requirement: Local persistence
The application SHALL persist settings, original/final history, corrections, vocabulary, provider preferences, prompts and usage in migrated SQLite without plaintext credentials or default audio retention.
#### Scenario: Restart
- **WHEN** the application restarts
- **THEN** settings and retained history load from local storage

### Requirement: User control
The application SHALL provide history search/filter/edit/delete, vocabulary CRUD/import/export, history disable/retention, personal data export and local-only settings.
#### Scenario: History disabled
- **WHEN** a dictation completes with history disabled
- **THEN** the result remains usable in the session but is not persisted as a dictation

### Requirement: Transparent usage
The application SHALL show audio/token usage, label user-entered rates as estimates and gate cloud requests against a configured monthly estimated limit.
#### Scenario: Missing rates with active budget
- **WHEN** a cloud request cannot be estimated against a configured budget
- **THEN** the user must configure rates before the request is sent
