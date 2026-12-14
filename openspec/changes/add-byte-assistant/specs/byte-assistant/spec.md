## ADDED Requirements

### Requirement: Separate interaction modes
The app SHALL route chat and actions independently of dictation and allow press-to-set shortcuts.

#### Scenario: Voice question
- **WHEN** the chat shortcut is held and released
- **THEN** the question is transcribed without automatic insertion or a dictation history entry

### Requirement: Reviewed communication
Byte SHALL require explicit approval for each addressed draft handoff and each direct send.

#### Scenario: Cancel a send
- **WHEN** the user cancels the native recipient and body review
- **THEN** Byte neither opens a compose link nor invokes a delivery provider

### Requirement: Bounded commands
Byte SHALL recognize supported English, Hindi and Hinglish actions and keep model responses separate from executable intents.

#### Scenario: Unrecognized action
- **WHEN** a request does not match a supported action
- **THEN** Byte suggests supported commands without launching a program

#### Scenario: Chat task
- **WHEN** a user directly requests a supported launch, search or file creation in chat
- **THEN** Byte honors the same launch and search permissions as Actions, requires approval for file creation and never overwrites files

### Requirement: Floating replies
Byte SHALL display a temporary, non-interactive caption beside the visible companion for ordinary replies.

#### Scenario: Moving the companion
- **WHEN** the user drags Byte during a reply
- **THEN** the caption follows Byte within the display and disappears after playback or cancellation

### Requirement: Optional local context
Byte SHALL keep durable preferences and recent exchanges encrypted for the Windows account only when local Ollama memory is enabled.

#### Scenario: Clear saved context
- **WHEN** a user clears the conversation
- **THEN** saved preferences and recent exchanges are removed

### Requirement: Hands-free commands
Byte SHALL require opt-in, local-only mode and local speech for wake phrase listening.

#### Scenario: Wake phrase followed by a command
- **WHEN** a local transcript begins with the wake phrase and a recognizable task
- **THEN** the same task permissions and message approval apply as for keyboard activation

### Requirement: Desktop tasks
Byte SHALL ask before screen analysis and file changes even when automatic app launch is enabled.

#### Scenario: Move a file
- **WHEN** a move inside Documents is approved
- **THEN** Byte moves the selected file only if the destination does not already exist

#### Scenario: Describe a screen
- **WHEN** the user approves a one-time description
- **THEN** only the selected display image is sent to the local vision model
