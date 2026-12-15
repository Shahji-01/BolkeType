# Studio · Windows preview 0.15.0

Quit any older copy from its tray menu before testing. Launch the unpacked desktop app or install the unsigned Windows preview. Press **Ctrl + K** while the main window is focused to find Studio. Select a downloaded local speech model under Settings. For rewrites and meeting summaries, select an installed local Ollama model under Settings → Byte.

## Desktop companions

Choose **Settings → General → Desktop companion**. Select Byte, Switch or Dot, then choose **Show** if hidden. The same selection is available under **Companion** when right-clicking a visible companion. Drag to move, tap for a reaction, hold to record, release to finish and double-click to open the app. Switch and Dot have a mint microphone meter while recording. They share Byte’s voice, shortcuts and permission settings. Their original shells replace Byte’s optional accessory overlays.

## Live typing

In **Studio → Personalize**, enable **Type completed phrases while speaking** and save. Use local Fast mode and automatic insertion. Start in a Windows Edit or supported RichEdit field with no selection. After a pause, completed phrases appear at the caret. Unsupported editors such as browser fields keep the usual final insertion path. Private sessions, confidence review, configured snippets, app or site rules, writing profiles and enhanced output defer live typing.

Moving the caret, changing fields or revising already typed text stops delivery. Compare the final preview with the editor before copying. Cancel leaves previously typed phrases in place. The live route accepts single-line results up to 2,000 UTF-16 units. It never presses Enter. Use editor Undo to remove earlier phrases.

In Smart mode try “मिलना सोमवार नहीं मंगलवार को ५ बजे नहीं ६ बजे”. Turn on learning in Personalize to remember spelling edits such as “git hub” to “GitHub” when copying or inserting edited previews. Remove learned entries under Vocabulary. The optional idle setting releases model memory after ten minutes of inactivity. The next recording can take longer.

## Quick setup

On first launch, select **Check my setup**. This briefly opens and immediately releases the default microphone to check permission. The app recommends an installed model, selects an installed English voice for Byte and shows replacement shortcut suggestions for reported conflicts. Review those suggestions before applying. If no weights are installed, the download button requests the recommended model from Hugging Face. A local voice does not install an Ollama chat model. Use the guided steps for a different microphone or shortcut.

The sample stays in preview. Finish setup to start dictating into other apps. Existing installations keep their preferences.

## Everyday dictation

On Home, the speed button shows the current setting. Click **Accuracy** once to enable **Fast** and local model preloading. To control memory separately, use **Studio → Personalize**. Fast mode uses one recognition beam. After enough speech, it processes phrases at around 260 ms of silence, or 180 ms for longer phrases. With live text enabled, provisional words also appear while you continue speaking. Only the final transcript can go into the editor. Short recordings use a smaller encoder window unless confidence timestamps are needed. Low-confidence, looping or truncated results can trigger a standard-width retry. A continuous utterance still needs decoding after release. Short pauses, noise and low-end hardware can delay the result. If phrasing or names suffer, use Accuracy. Studio → Privacy shows time from recording stop to completion, including review preparation, and the duration processed early. This metric does not verify that another application rendered the text.

Choose **Auto per phrase** to let Whisper detect a language independently after pauses. Use **Hinglish** for Hindi with English terms. For a fixed local language, choose Bengali, Gujarati, Marathi, Tamil, Telugu, Kannada, Malayalam, Punjabi, Urdu or Nepali from Home. Quality varies by model. Automatic detection does not identify the language of every word. Turn on Indian currency formatting for simple amounts such as “two lakh rupees” or “दो लाख रुपये”. Always review sensitive numbers. Use a writing profile for Roman Hinglish output.

Use **Local speech hints** for preferred name spellings such as Rishabh or Abhinav. In **Vocabulary**, add a recognized spelling such as ऋषभ and a preferred spelling such as Rishabh. Explicit vocabulary wins over hints. Developer mode recognizes forms such as “git hub” and “use effect”. Smart mode accepts “कॉमा”, “नई लाइन”, “प्रश्न चिन्ह” and “पूर्ण विराम”. Review names and punctuation before sending.\n\nUnder **Direct typing**, select a preset or enter executable names separated by commas, such as `notepad.exe, Code.exe`. The direct route uses Windows Unicode input and leaves the clipboard alone. Use standard paste for longer text. Both routes reject terminals and multiline text. Native field detection is best effort. Browser tabs can share a native control, so keep the intended field focused. Use the paste-last shortcut only after checking the result to avoid duplicates.

### Writing Twin

1. Select a downloaded local Ollama model under Settings → Byte. Use Original writing style. Explicit app or browser rewrite styles take precedence.
2. Open Studio → Personalize. Give the profile a name and optionally specify one executable. Paste a sample of at least 15 characters. **Learn style and clear sample** uses local rules for tone, sentence length, punctuation and emoji frequency. It clears the sample from the form. You can set every field manually.
3. Pick the output language and save. A named app profile takes priority over a default profile. Choose **Turn off** to disable the default. Delete or edit individual app profiles. The feature stores the profile settings locally. It does not train a model or retain the sample as a writing example.
4. Dictate and review the result. Drafts are never inserted automatically. If a protected token or number changes, the original remains available. Private dictation skips profiles. Normal history settings still apply.

### Byte

Enable **Move Byte away** in Personalize to temporarily reposition the companion when a native typing caret would be covered. Dragging takes priority. Enable **Show provisional text** and **Show recent speech** together for visible live captions. Keep these off during screen sharing. Private dictation suppresses Byte's provisional captions. Right-click Byte for quick commands, Studio, and recent insertion undo when available.

## Voice workspace

- **Byte → Hands-free** uses local speech and the Byte Ollama model. Speak English, Hindi or Hinglish. Byte answers in English. Enable voice replies to hear it. Outside private sessions, Byte remembers the last four exchanges until you stop. Visible replies remain until cleared. Use Byte Actions separately for commands.
- **Settings → Byte → Keep talking while using other apps** lets an active conversation continue when the window loses focus or goes to the tray. This is off by default. Press Ctrl+Alt+B to start or stop. To customize it, click Toggle hands-free, press your keys and save. A red dot on the tray icon means the session is active. Nearby voices may be picked up.
- Say “end the conversation”, “stop listening” or “bas karo” while listening. During playback, spoken interruption requires the voice interruption setting. You can also right-click the tray icon to stop or press Esc in the focused app. Two idle minutes, Windows lock or sleep, dictation or entering Studio ends the session. Independent “Hey Byte” listening resumes if enabled.
- **Ctrl + K** opens navigation, question and command controls. Assign a global Command palette key in Shortcuts. For saved routines, put “Wait 2 seconds” between actions. Use a whole number from 1 to 30. Keep any draft last. Approval is required before sending.
- **Personalize** includes optional private dictation. It skips dictation history, recording checkpoints, nearby hints, title lookup and learned spelling updates. It does not erase earlier data or disable the selected provider, clipboard, usage counters or wake listening. Use local-only mode for offline transcription. The exclusion list checks the active executable when starting manual or shortcut recording. Turn wake listening off separately.
- Try **Browser writing rules** with “Gmail”. A match is based on a title fragment and can be ambiguous. The first matching title takes priority over the executable rule. Only the rule name leaves the Windows capture function. Choose a writing preset and save changes. Device recommendations only select installed local models.
- Turn on live speech and caret placement, hide Byte and focus another editor. If the editor doesn't expose a native Windows caret, the bar uses the pointer. Extended local-only dictation raises the three-minute cap to ten minutes. Silence stop still applies in toggle mode.
- **Write** can make a developer brief from your source and optional constraints, or read up to 3,000 characters aloud. For dynamic snippets try the cue “log entry” with the template `{date} {time} {input}`. Say “log entry fixed search”. For selected-text editing, try “replace second occurrence of run with walk” or “delete last paragraph”. Byte Actions also accepts “undo last insertion” while the original target and text can be verified.
- **Library → Find related notes** uses local Ollama with `nomic-embed-text`. Download it once with `ollama pull nomic-embed-text`. The model sees the query, note titles and the first 1,200 characters of each saved note. Vectors are temporary. Full-note keyword scoring also works when the model is unavailable.

## Direct Pocket pairing

1. On a trusted network, open **Studio → Pocket → Create pairing code**. On the phone open the built Pocket page in a secure browser and expand **Pair with Studio**.
2. Choose a photo of the desktop QR or paste the code. Tap **Use pairing text**. Import the phone’s reply image or paste the reply into Studio and click **Use pairing text**.
3. Compare the eight characters on both screens. Only accept matching codes. Keep the QR images private and delete any screenshots afterward.
4. Send text in either direction or record a clip of up to 45 seconds in Pocket and tap **Send voice clip**. Review the received content in Studio. Select **Transcribe locally** to process a clip. A new transfer replaces any unopened incoming item.
5. Disconnect when finished. The direct WebRTC session has no configured relay, expires after ten minutes and closes when leaving the Studio tab or locking Windows. If pairing fails, try the encrypted file transfer below. Camera capture and local network access depend on browser support.

## Dictation

- In **Studio → Personalize**, enable live previews for local speech and save. The first request starts after about 0.8 seconds. The app decodes up to twelve seconds of recent speech per request and accumulates earlier words by timestamp. Overlapping previews may repeat or miss words. This sliding-window approach depends on recognition speed. A slow CPU may take longer. Byte replaces the external dictation panel when visible. Open the main window to see recent speech while Byte is visible.
- Final recognition uses the full recording. Only the final text can reach history or another application. New profiles insert automatically. Existing settings are preserved. Use **Home → After transcription** to change this. Keep the original field focused. Flagged transcripts and style rewrites still require review. After a focus change, use the Paste last result shortcut from the intended editor.
- In Smart mode try “Meet on Monday, actually Tuesday at five, actually make it six”, “new paragraph”, “bullet point” or “numbered list apples next item tea”. Backtracking is limited to recognized patterns. Check dates, names and numbers.
- In Developer mode try “camel case get user name”. Use **Studio → Write** for other case conversions, commit summaries, documentation or prompt generation.
- In Personalize save a cue and expansion. Speak just the cue. To choose a writing style automatically, add a Windows executable name like Code.exe or WhatsApp.exe. Browser tabs share one executable. The preview lets you check the model output before insertion.
- Opt-in spelling learning compares a single edited word with its original when you copy or insert an edited preview. Review or delete saved replacements in Vocabulary. Quiet speech uses automatic gain when supported by the microphone.

## Review and recovery

- In Personalize, switch on review to flag local words below 0.62 model probability and check common dates and numbers. Review chips may refer to the original speech. This is a heuristic. Check the entire text.
- Enable local context only if you want Windows to read a small region around the caret. Only eligible capitalized words and Indic terms become temporary recognition hints. Local speech hints accept a comma-separated list. Import a reviewed identifier pack from the VS Code command **Byte: Export Selected Project Symbols for Speech**. Save changes after reviewing hints.
- Try “2.5 lakh rupees” or “Friday, sorry next Monday” in Smart mode. The mixed speech setting biases local recognition toward Hindi. Use Hinglish output for Roman script.
- Enable **Save encrypted recovery audio** to checkpoint local dictation after three seconds and then about every five seconds. Check **Studio → Write → Interrupted recordings** after restarting. Recover opens text for review. Delete audio after use. Disabling this feature deletes all checkpoints. The newest seconds can be missing.
- In History, expand Original transcript & processing and choose View earlier edits. Load a previous version and save the edit to restore it. Up to 50 saved edits appear per entry.
- With Byte Actions, try “Note to self, buy tea”. Confirm to store the categorized note in Library. Use Scratchpad in Write to organize longer thoughts.

## Selection editing

Assign your own **Magic Rewrite** and **Undo recent insertion** keys under Settings → Shortcuts & insertion. Both start unassigned to avoid taking over editor shortcuts. Select text in another app and use the new shortcut. Alternatively, hold the Byte Actions key and say “Make this professional”, “Make this shorter”, “Turn this into a prompt” or “Draft a reply to this”. Authorize reading the selection. You can also select a passage and use the Actions shortcut to say “Delete the last sentence” or “Change Sharma to Verma”. Replacement needs exactly one matching phrase. Empty results are refused.

Review the editable output. **Accept** updates the source inside Studio. **Replace original selection** attempts a single-line replacement while the original selection is still valid. If the editor does not expose Windows UI Automation selection data, use Copy. Replacement expires after two minutes. To undo a recent insertion, keep the caret after that exact text in the same editor and press the assigned shortcut within 30 seconds. The Windows control must support range selection. Use the editor’s own undo for unsupported controls. Undoing a supported rewrite restores the original selection text.

## Vision, routines and meetings

- Paste one or two images into the region box after using **Win + Shift + S**. Type a question and approve the local vision request. Without pasted images, the app requests one full display capture. Use a local vision model. Hide private windows first.
- In **Routines**, save up to five supported actions. Try “Run routine Morning”. Each step uses Byte permissions. File operations need approval and a message draft must come last. Nothing is automatically sent. The focus timer shows a Windows notification at the end of a session while the app stays running.
- **Meetings** uses the selected microphone and optionally a second Windows audio input. Select Stereo Mix only if it is available and everyone agrees to capture all computer sounds. Use headphones. The labels identify sources, not individual people. Enable English translation for eight-second sections. Schedule a follow-up exports a calendar file without inviting anyone. Get everyone’s permission and tick the consent checkbox. Add speaker labels manually. The local speech model transcribes sections of at most about twenty seconds. A label applies to the section when it is submitted. Stop before changing pages or starting ordinary dictation. The recorder also stops on hide, lock, a backlog of five sections, or after two hours. Review the text, save a note and choose Meeting notes or Follow-up email. Use excerpts for very long meetings. Model inputs are limited to 30,000 characters and model context can be shorter.
- **Library** stores notes encrypted for this Windows account. Say “Save last dictation as Ideas”, “Read note Ideas” or “Find dictation authentication”. History is separate and can be disabled. Saved preferences require local Ollama memory. The Library export command writes readable JSON.

## Distribution and extensions

- **Byte Pocket** is a browser page. In Studio → Write → Save for later, open the transfer section. Export an encrypted .byte file using a unique passphrase of at least twelve characters. Move the file yourself. Open pocket.html from the built website in a compatible secure browser to decrypt or create a note. To send a voice clip, choose Record voice, stop after up to 45 seconds, enter a passphrase and choose Encrypt voice. Transfer the .byte file to Studio and select it under Byte Pocket using the same passphrase. The selected local Whisper model transcribes it. The page does not provide account sync, recovery or native mobile recording. A phone keyboard may use cloud speech.
- In VS Code use **Extensions → Install from VSIX** and select Byte-Developer-0.15.0.vsix. In a trusted workspace run **Byte: Export Workspace Voice Snippets**, choose filenames and import the JSON in Personalize. Use **Byte: Start a Workspace Task and Open Local Preview** to choose an existing trusted VS Code task and an optional localhost port. Review the task before confirming. Check its terminal for startup errors before opening the preview. The other commands format an identifier or build a Markdown prompt from selected code. The extension does not read the entire workspace or send code to a service.
- Text-only snippet packs are JSON arrays of objects with cue and text fields. Import, review and save. There is no arbitrary plugin execution.
- To test an isolated profile, launch the unpacked executable with `--portable` from a writable directory after closing other copies. It stores app data in GupShupData beside the executable. Windows encryption, Ollama and voice installations remain machine-dependent.
## Tune your voice and edit a draft

Open **Settings → Tuning** with a local Whisper model installed. If none is available, download one under Speech first. Choose English, Hindi or Hinglish in Voice calibration. Use **Record sentence**, read the line, then press **Stop** within 14 seconds. Repeat for all five lines. **Apply to draft** changes the current settings form. Choose **Save settings** to persist it. Calibration is also available after the setup check when the chosen model is installed.

The word match compares the prompt and transcript, including word order. Alternate spellings or scripts can reduce the score. The app uses the measured microphone levels, transcription time and word match to recommend gain, noise suppression and recognition mode. It does not train a voice model. Samples are processed locally without entering dictation history. Moving to another window cancels sample capture.

**Compare installed models** times the same sample on each installed model. A model load can affect the result. Among models within five points of the best match, the app recommends the fastest. Below 60% match it uses hardware and availability instead. **Use recommended settings** selects local speech, Fast mode, warmup and idle unloading. Save the draft to apply these changes.

On Home, the recognition language controls how the app hears you. The output selector controls how it writes. Choose **As spoken** for ordinary auto-insertion. Other output choices need a downloaded local Ollama model selected in Byte settings and open for review. Use Vocabulary for preferred names and spellings. Review codes, quantities and times before copying.

**Refine with Byte** supports a typed edit instruction or a short spoken request using local Whisper. Select **Preview edit**, compare the two drafts and use or discard the revision. Each accepted draft can be edited again. Undo applies to the draft only. Copying a revised draft does not change the earlier history entry. Closing the result or leaving the editor clears the revision stack.
