# Byte Chat and Actions

New voice installations use `%LOCALAPPDATA%\BolKe Type\voices`. If you already have `%LOCALAPPDATA%\GupShup Likho\voices`, keep using that folder for both engines. BolKe Type checks it first.

Open **Byte** in the sidebar. The floating companion is optional. Select Byte, Switch or Dot under **Settings → General**. Right-click the visible companion and choose **Talk to** followed by its name. Each uses the same local assistant and confirmation settings. To test without a microphone, type requests in the same panel.

## Try the five changes in 0.8.0

1. Hold the Byte shortcut to interrupt a spoken answer and ask a new question. Kokoro starts loading during voice capture and stays available for three minutes after playback. To interrupt without touching the keyboard, enable both listening options in Settings → Byte. Say “Hey Byte, stop” or “हे बाइट रुको” during playback. Use headphones. Voice interruption works after local transcription and can take a few seconds. Wait for silence before giving the next command.
2. Join up to five supported tasks with “then”, “phir” or “फिर”. Try “Create a folder called Projects, then create a Python file called example, then move it to Projects”. Approve each file change. A declined or failed step stops the sequence. Earlier completed changes remain. Use searches, reminders and message drafts as the final step. Byte keeps their contents together. Discovered Start menu apps require a separate request.
3. Watch the mouth follow Kokoro audio. Byte nods while speaking and shows sparkles when a task finishes. Windows reduced-motion settings disable these effects.
4. Under **Local voice input**, choose automatic detection, English, Hindi or Hinglish. Hinglish biases recognition toward Hindi with English technical terms. It can produce Devanagari. Reply language and ordinary dictation are separate.
5. With local-only mode and Ollama enabled, select an error in your editor, hold the Actions shortcut and say “Explain this error”. Approve the selection, then ask “How do I fix it?” For a screen description, say “Describe my screen”, approve once and ask “About that, what app was visible?” Say “Clear context” to forget the reference. This temporary context expires after three minutes and stays out of saved preferences and chat memory.

## Local setup in 0.8.0

For English replies to English, Hindi and Hinglish input, choose **English** and **Kokoro · Heart (English)** in Settings → Byte. Adjust speed and pitch, then save. The configured development machine uses `byte-gemma:latest`. On another machine, choose an installed Ollama model from `ollama list`. A local vision model is required for screen descriptions.

Kokoro is an optional separate installation. In `%LOCALAPPDATA%\BolKe Type\voices`, use a Python virtual environment named `kokoro` with `kokoro-onnx` installed. Place `kokoro-v1.0.onnx` and `voices-v1.0.bin` directly in the voices folder. Windows speech is available without those files.

- Under **Hands-free listening & memory**, enable listening only if you want the microphone active while idle. Use local-only mode and local speech. Say “Hey Byte, open Google” in one breath. False triggers are possible.
- With local memory enabled, try “Remember that I like brief replies” and “What do you remember about me?” Clear the conversation to erase saved context.
- Set action permission to automatic for recognized launches and searches. Try “Open VS Code” followed by “Create a Python file called example”. Check the proposed file operation before approving. Try “Rename it to sample.py” or “Move it to Projects” with an existing Projects folder in Documents. Media play and pause use the same Windows toggle.
- Update checks contact GitHub and can download an installer. Automatic checks are off by default. Only use published releases from a trusted publisher.

## First use

1. For voice input, download Whisper Small in Speech settings. Byte requests use automatic language detection. English, Hindi and Hinglish results depend on the audio and speech engine. Dictation retains its own language choice.
2. Hold **Ctrl+Shift+B** to ask a question. Release to process it. Try “Hello Byte” or “समय बताओ”. These greetings and time checks work without an AI model.
3. Hold **Ctrl+Shift+A** for a desktop action. Try “Open Google”, “Google kholo” or “गूगल खोलो”. Byte asks before launching by default. Press **Esc** to stop a spoken reply.
4. In **Settings → Byte**, click either shortcut and press the desired combination. Use × to disable a shortcut. Set the voice, reply language, personality, contact aliases and action permissions, then **Save settings**. Change conflicting shortcuts if another app owns them.
5. For local questions, code explanations, summaries and writing, start Ollama and run `ollama pull qwen3:4b-instruct` once. Enter `qwen3:4b-instruct` under **Settings → Byte → Local Ollama model for Byte** and save. This setting leaves dictation editing alone. If blank, Byte shares **Providers → Text enhancement**. Cloud providers require turning off local-only mode and configuring a key and model.
6. For offline neural speech, choose **Piper · Rohan (Hindi) + Ryan (English)** and **Match my language**. Byte uses Rohan for replies containing Devanagari and Ryan otherwise. Latin-only Hinglish can sound English. Press **Esc** to interrupt. If Piper fails to start, Byte tries a Windows voice.

The Piper option requires a separate local installation. Under `%LOCALAPPDATA%\BolKe Type\voices`, create a Python 3.12 virtual environment named `piper`, install `piper-tts==1.9.1` there and place both the ONNX and ONNX JSON files for each voice directly in the voices directory. The [Rohan](https://huggingface.co/rhasspy/piper-voices/tree/main/hi/hi_IN/rohan/medium) and [Ryan](https://huggingface.co/rhasspy/piper-voices/tree/main/en/en_US/ryan/medium) files stay on this computer. They are not included with the app.

Chat answers use the last four exchanges as context. Clear conversation resets that context. Conversation text and actions stay out of dictation history. The provider receives the question and recent context when used. See [Privacy](PRIVACY.md). Windows voices depend on installed speech packs. Long spoken replies stop after 1,400 characters or two minutes. The full text remains visible.

## Supported actions

Hold **Ctrl+Shift+B** for conversation or a common task. Chat recognizes app launches, searches, file and folder creation, and message drafts. Choose **Settings → Byte → Allow simple actions** to open apps and run Google searches immediately from either shortcut. Use **Ctrl+Shift+A** for the full command list. Dictation keeps typing what you say.

When the floating companion is visible, a click-through speech bubble follows Byte. It reveals words at an estimated pace based on playback duration. Press Esc to dismiss. Drafts open in the main window for review. With Byte hidden, chat opens the main window.

| Say or type | What happens |
| --- | --- |
| Open Google, Gmail, WhatsApp, Calculator, Notepad, YouTube or VS Code | Opens a supported URL or app. “Open email” opens Gmail. WhatsApp uses the web version if Windows has no registered handler. |
| Open VS Code and create a file called hello.py | After approval, creates a blank file in Documents and opens it in VS Code. “Create a file called notes.txt” shows the file in Explorer. Existing files stay untouched. |
| Open my last VS Code project | Shows a local project candidate from VS Code history for approval if available. Check the folder name before confirming. |
| Google pe React search karo | Opens Google Search in the default browser. The query leaves your device. |
| आवाज़ बढ़ाओ, volume kam karo, mute | Adjusts Windows volume or toggles mute. |
| Take a screenshot | Opens the Windows snipping tool so you can select the area. |
| Create a folder called Projects | Requests approval for one new folder under Documents. |
| Remind me at 6 PM to call home | Shows the interpreted time for approval. Keep the app running. Overdue notifications appear on next launch. Manage reminders under Settings → Byte. |
| Summarize this page, explain this code | Select text in the target app first, use the Actions shortcut, then approve reading up to 10,000 characters. If the app does not expose its selection, paste text after “Summarize:” or “Explain:” in Actions. |
| WhatsApp pe Rahul ko message kar ki main late aaunga | Prepares a WhatsApp draft for review. |
| राहुल को मैसेज भेजो कि मैं देर से आऊंगा | Looks up the exact alias राहुल. Add aliases for alternate spellings or enter the number manually. |
| Email Rahul saying the meeting is tomorrow | Prepares a draft with an editable subject and body. |
| Write an email requesting leave | Uses the selected model or a basic leave template. Replace placeholders before sending. |

Actions match supported phrases. They cannot run arbitrary programs or scripts. Restricted mode blocks desktop actions and delivery. Automatic mode skips confirmation for simple app launches, searches and volume changes. Folder creation, screen snipping, reminders, reading selections and outgoing communication require approval.

## Message approval

Add aliases under **Settings → Byte** using one line per name, for example `Rahul | +919000000000 | rahul@example.org`. Replace the example values with verified contact details. Ambiguous names require manual recipient entry. Check the exact number or address and the wording, especially after speech recognition.

- **Review draft** asks before opening your mail client or a WhatsApp compose link. Press Send yourself in the receiving app.
- **Review & send** appears only for configured direct delivery. Review the recipient, message and account in the native dialog. **Cancel** is the default. Only clicking **Send now** authorizes that specific submission. Saying “yes” cannot authorize it.
- **Optional direct sending** in Byte settings supports classic Outlook’s default Windows account and a WhatsApp Business Cloud API account. For WhatsApp, enter the sender phone number ID, valid Graph API version and access token. Save the token separately, enable cloud access and save settings. Ordinary consumer WhatsApp uses the draft flow.
- A submission can be queued or rejected by the provider. Check the outbox or conversation before retrying. Byte does not retry sends automatically.

The **Open draft** path shares content with the chosen client or WhatsApp link. Discard a draft if you do not want to share it. Clearing the conversation removes drafts and messages from the panel. This does not recall a submitted message.
