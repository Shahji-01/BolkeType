# Security

Renderer: context isolation, sandbox, no Node integration, restrictive CSP, denied navigation/popups, microphone-only permission for the application origin. IPC checks sender and validates schemas and payload sizes.

Service: 127.0.0.1 only, OS-assigned port, random per-launch bearer token, no permissive CORS, bounded request bodies, no client-specified filesystem paths. No unauthenticated health route. Requests and transcripts are not logged.

Secrets: safeStorage uses Windows DPAPI; encrypted blobs are stored separately from SQLite. The UI can set or delete a key and inspect its presence, never retrieve one. Cloud endpoints are fixed; Ollama uses loopback only. Model IDs are user-configurable and validated, not URLs.

Native insertion uses fixed Win32 calls. Ordinary dictation is never interpreted as a command and Enter is never synthesized. Elevated applications may refuse insertion; the app falls back to manual copy. No administrative privileges are requested by the application.

Dependencies are lockfile-pinned. Run npm audit and Python dependency audits before release. Code signing and independent security review are release gates, not implied by passing unit tests.

Actions and explicit chat requests use a fixed command list. Both shortcuts use the selected action permissions. Automatic searches send the query to Google immediately. Byte creates new files only in Documents with exclusive creation. The isolated caption window receives reply text and timing, with no access to draft fields, history or settings. Model replies never run actions. Draft and delivery handlers revalidate recipient and content in the main process. The approval dialog defaults to Cancel. Voice replies cannot authorize delivery. Direct sending is disabled by default. The app passes speech and Outlook data over stdin to fixed scripts. Selection reading requires confirmation and a matching target process, and skips controls marked as passwords.
