## ADDED Requirements

### Requirement: Explicit hands-free sessions
The desktop SHALL start hands-free chat only on request, require opt-in for background sessions, indicate active sessions in the tray and accept a configurable toggle and spoken stop commands.

#### Scenario: Focus changes
- **WHEN** a conversation is active and the user switches to a different application
- **THEN** chat ends unless background conversation is enabled

#### Scenario: Stop while minimized
- **WHEN** the user says "end the conversation" while Byte listens in the tray
- **THEN** the session ends without sending the command to the chat model or opening the window

#### Scenario: A previous turn completes late
- **WHEN** a previous session submits audio or a stop request after the user starts another conversation
- **THEN** the desktop ignores the stale request

### Requirement: Discoverable preferences
The desktop SHALL keep daily tasks in primary navigation and provide search across settings and advanced tools.

#### Scenario: Navigate away with changes
- **WHEN** a user changes a shortcut preference then visits Diagnostics and returns
- **THEN** the change remains a draft until saved or discarded

### Requirement: Immediate recording feedback
The desktop SHALL show an elapsed timer with the active companion or compact panel and expose recovery actions for failed capture.

#### Scenario: Recording with a companion
- **WHEN** a user holds the companion to record
- **THEN** its meter shows elapsed time without a second recording panel

### Requirement: Efficient history updates
The desktop SHALL deliver a newly saved entry to the main workspace without fetching the full history on every completion.

#### Scenario: Private dictation
- **WHEN** a private dictation completes
- **THEN** no saved entry is added to history

### Requirement: Reviewable local edits
The desktop SHALL preview exact phrase replacements locally and reject ambiguous matches.

#### Scenario: Single match
- **WHEN** a user requests a replacement with one matching phrase
- **THEN** the original remains until the user accepts the preview and the edit can be undone
