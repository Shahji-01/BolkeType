## Context
The desktop window has limited vertical space on small laptops. The previous guide shared the same scroll area as a large dashboard. The website must work from a local file and a static server.

## Goals / Non-Goals
Give the recorder priority. Keep voice data and provider keys completely separate from the website. Preserve desktop storage and IPC contracts.

## Decisions
Use shared locally rendered waveform artwork, a bundled variable typeface and a restrained blue accent. Use separate setup and workspace views, an explicit download state, a scrolling content pane and grouped settings. Ship static HTML, CSS and JS alongside a copy of the installer. A labeled sample demonstrates editing with no microphone permission.

## Risks / Trade-offs
- Compact windows can obscure controls. Exercise minimum sizes, both themes, keyboard navigation and long content.
- Static downloads need a built installer. The site packaging script checks for the installer before distribution.
- A new visual style can obscure privacy state. Keep local and cloud status visible and label any opt-in processing.
