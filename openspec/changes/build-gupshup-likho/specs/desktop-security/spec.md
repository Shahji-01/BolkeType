## ADDED Requirements
### Requirement: Process isolation
The application SHALL sandbox its renderer, disable Node integration, validate IPC senders/payloads, deny unexpected navigation and authenticate the loopback-only Python service with a random per-launch token.
#### Scenario: Unauthenticated service access
- **WHEN** a request omits the session token
- **THEN** the service rejects it without exposing local data

### Requirement: Secret protection
The application SHALL encrypt credentials using OS-backed secure storage, expose only configured status after saving, and never include secrets or dictated text in logs.
#### Scenario: Encryption unavailable
- **WHEN** OS secure storage is unavailable
- **THEN** saving a provider key fails without a plaintext fallback

### Requirement: Delivery evidence
The application SHALL provide reproducible setup/build instructions, Windows installer configuration, automated verification and an accurate list of remaining manual acceptance gates.
#### Scenario: Untested compatibility
- **WHEN** an external application or language recording has not been tested
- **THEN** documentation marks it unverified instead of claiming universal compatibility or fixed accuracy
