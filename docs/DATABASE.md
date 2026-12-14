# Local database

Location: Electron userData / `gupshup.sqlite`. SQLite runs in the Python process with WAL journaling, a process lock, bound SQL parameters and secure-delete enabled. The migrations table records schema version 1.

| Entity | Contents |
|---|---|
| settings | Validated preferences, nested provider model/rate configuration and per-mode custom prompts |
| dictations | UUID, original/final text, mode, providers, language, duration, word count and UTC creation time |
| vocabulary | Unique spoken term, preferred spelling, category and notes |
| corrections | Previous and corrected text linked to a dictation |
| usage | Provider, operation, duration, reported tokens, nullable estimated USD cost and UTC time |
| migrations | Applied schema versions |

Provider configurations and custom prompts are small bounded preference objects, stored as JSON settings rather than redundant relational tables. This is a deliberate simplification for a single-user application. Original transcript is never overwritten by a history edit. Deleting a dictation also deletes its corrections. Retention runs on history reads and settings saves.

Personal export is versioned JSON and excludes credentials/audio. Encrypted credential files live in a separate credentials folder. No audio is persisted. Backup via Export personal data before upgrades; user data is preserved by the installer. JSON exports are readable personal data, not encrypted backups.
