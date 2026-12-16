import { useState, useEffect, useRef, type ReactNode } from 'react';
import { AudioLines, MessageCircle, ArrowUpRight, ShieldCheck, VolumeX } from 'lucide-react';
import type { Settings, MessageDraft, ByteReply, AssistantMode } from '../../../packages/shared/contracts';
import { ByteArt } from './Byte';
import './assistant.css';

export function AssistantSettings({ s, change }: { s: Settings; change: (s: Settings) => void }) {
  type Alarm = { id: string; time: number; value: string };
  const [alarms, update] = useState<Alarm[]>([]);
  useEffect(() => {
    void window.gupshup
      .request<Alarm[]>('assistant.reminders')
      .then(update)
      .catch(() => update([]));
  }, []);
  const [token, updateToken] = useState('');
  const [saved, mark] = useState(false);
  const [feedback, status] = useState('');
  useEffect(() => {
    void window.gupshup
      .request<boolean>('assistant.hasToken')
      .then(mark)
      .catch(() => mark(false));
  }, []);
  async function storeToken(key: string) {
    try {
      await window.gupshup.request('assistant.token', { key });
      mark(!!key);
      updateToken('');
      status(key ? 'Token saved locally.' : 'Token removed.');
    } catch (e) {
      status((e as Error).message);
    }
  }
  const [voices, set] = useState<string[]>([]);
  const [previewError, setPreviewError] = useState('');
  const [example, setExample] = useState('welcome');
  async function previewVoice() {
    setPreviewError('');
    try {
      await window.gupshup.request('assistant.previewVoice', {
        example,
        byteVoice: s.byteVoice,
        byteSpeed: s.byteSpeed,
        bytePitch: s.bytePitch,
      });
    } catch (error) {
      setPreviewError((error as Error).message);
    }
  }
  const [message, report] = useState('');
  const [apps, listApps] = useState<string[]>([]);
  useEffect(() => {
    void window.gupshup
      .request<string[]>('assistant.voices')
      .then(set)
      .catch(() => set([]));
  }, []);
  return (
    <section className="panel form-panel">
      <h2>Byte assistant</h2>
      <label>
        Local voice input
        <select
          value={s.byteInput}
          onChange={(e) => change({ ...s, byteInput: e.target.value as Settings['byteInput'] })}
        >
          <option value="auto">Detect language automatically</option>
          <option value="hinglish">Hinglish · Hindi with English terms</option>
          <option value="hi">Hindi</option>
          <option value="en">English</option>
        </select>
      </label>
      <small>
        Applies to Byte and wake listening. Try Hinglish for mixed speech. Reply language and dictation stay
        independent.
      </small>
      <details>
        <summary>Hands-free listening &amp; memory</summary>
        <small>
          In local-only mode with Ollama, ask “Explain this error” while text is selected, then “How do I fix
          it?” The approved selection or screen description stays available for three minutes. Say “Clear
          context” to forget it sooner.
        </small>
        <label>
          <input
            type="checkbox"
            style={{ width: 'auto' }}
            checked={s.byteWake}
            disabled={!s.byteWake && (!s.localOnly || s.speechProvider !== 'local')}
            onChange={(e) => change({ ...s, byteWake: e.target.checked })}
          />{' '}
          Listen for “Hey Byte”
        </label>
        <label>
          <input
            type="checkbox"
            style={{ width: 'auto' }}
            checked={s.byteInterrupt}
            onChange={(e) => change({ ...s, byteInterrupt: e.target.checked })}
          />{' '}
          Listen for voice interruptions during replies
        </label>
        <small>
          Use headphones to reduce echo. During playback, say “Hey Byte, stop” to silence the reply or “end
          the conversation” to exit hands-free.
        </small>
        <small>
          Uses the microphone in the background, including in the tray. Requires local-only mode and a local
          speech model. Say “Hey Byte, open Google” in one breath. Nearby voices can trigger actions.
        </small>
        <label>
          <input
            type="checkbox"
            style={{ width: 'auto' }}
            checked={s.byteRemember}
            onChange={(e) => change({ ...s, byteRemember: e.target.checked })}
          />{' '}
          Remember my preferences and last four local chat exchanges
        </label>
        <small>
          Say “Remember that I prefer short replies” to save up to 12 preferences. Encrypted for this Windows
          account and used only with Ollama. Clear conversation or disable memory and save to erase both.
        </small>
      </details>
      <label className="field">
        Action permissions
        <select
          value={s.bytePermission}
          onChange={(e) => change({ ...s, bytePermission: e.target.value as Settings['bytePermission'] })}
        >
          <option value="ask">Ask before each action</option>
          <option value="automatic">Allow simple actions</option>
          <option value="restricted">Disable desktop actions</option>
        </select>
        <small>
          Allow simple actions opens apps and runs Google searches immediately from either shortcut. It also
          allows volume changes. Messages and emails always require approval.
        </small>
      </label>
      <label className="field">
        Local Ollama model for Byte
        <input
          value={s.byteOllamaModel}
          placeholder="Use Text enhancement provider"
          maxLength={150}
          onChange={(e) => change({ ...s, byteOllamaModel: e.target.value })}
        />
        <small>Enter a downloaded model name to keep Byte local without changing dictation.</small>
      </label>
      <label className="field">
        Response language
        <select
          value={s.byteLanguage}
          onChange={(e) => change({ ...s, byteLanguage: e.target.value as Settings['byteLanguage'] })}
        >
          <option value="auto">Match my language</option>
          <option value="en">English</option>
          <option value="hi">हिन्दी</option>
          <option value="hinglish">Hinglish</option>
        </select>
      </label>
      <label className="field">
        Conversation style
        <select
          value={s.byteStyle}
          onChange={(e) => change({ ...s, byteStyle: e.target.value as Settings['byteStyle'] })}
        >
          <option value="friendly">Friendly</option>
          <option value="concise">Concise</option>
          <option value="teacher">Teacher</option>
          <option value="professional">Professional</option>
          <option value="developer">Developer</option>
          <option value="minimal">Minimal</option>
        </select>
      </label>
      <label className="field">
        Spoken replies
        <select
          value={s.byteSpeak ? s.byteVoice : 'off'}
          onChange={(e) =>
            change({
              ...s,
              byteSpeak: e.target.value !== 'off',
              byteVoice: e.target.value === 'off' ? '' : e.target.value,
            })
          }
        >
          <option value="">Automatic Windows voice</option>
          <option value="off">Off</option>
          {voices.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
        <small>
          {s.byteVoice === 'Kokoro · Mira (English)'
            ? 'Mira adjusts her tone and pauses to the words in each reply. Choose Mira Classic for a steadier voice.'
            : 'Piper switches voices automatically for Hindi and English.'}
        </small>
      </label>
      <div className="row">
        <select
          aria-label="Preview phrase"
          value={example}
          onChange={(e) => setExample(e.target.value)}
          disabled={!s.byteSpeak}
        >
          <option value="welcome">Greeting</option>
          <option value="encouragement">Encouragement</option>
          <option value="support">Reassurance</option>
        </select>
        <button type="button" className="button" disabled={!s.byteSpeak} onClick={previewVoice}>
          <AudioLines size={16} /> Preview voice
        </button>
        <small>Press Esc to stop.</small>
        {previewError && <small role="alert">{previewError}</small>}
      </div>
      <label className="field">
        Voice speed · {s.byteSpeed.toFixed(2)}×
        <input
          type="range"
          min="0.75"
          max="1.4"
          step="0.05"
          value={s.byteSpeed}
          onChange={(e) => change({ ...s, byteSpeed: Number(e.target.value) })}
        />
      </label>
      <label className="field">
        Neural voice pitch · {s.bytePitch} semitones
        <input
          type="range"
          min="-4"
          max="4"
          step="1"
          disabled={!/^(Kokoro|Piper)/.test(s.byteVoice)}
          value={s.bytePitch}
          onChange={(e) => change({ ...s, bytePitch: Number(e.target.value) })}
        />
      </label>
      <details>
        <summary>Installed apps &amp; Windows updates</summary>
        <button
          type="button"
          className="button"
          onClick={() =>
            void window.gupshup
              .request<string[]>('assistant.apps')
              .then(listApps)
              .catch(() => report('Could not read the Start menu.'))
          }
        >
          Find Windows apps
        </button>
        {apps.length > 0 && <p style={{ maxHeight: 160, overflowY: 'auto' }}>{apps.join(' · ')}</p>}
        <label>
          <input
            type="checkbox"
            style={{ width: 'auto' }}
            checked={s.autoUpdate}
            onChange={(e) => change({ ...s, autoUpdate: e.target.checked })}
          />{' '}
          Check GitHub for updates and release notes
        </label>
        <small>
          Checks at startup and every 12 hours. Preview builds only notify you. Signed builds download updates
          and install on quit.
        </small>
        <label>
          <input
            type="checkbox"
            style={{ width: 'auto' }}
            disabled={s.localOnly && !s.usageAnalytics}
            checked={s.usageAnalytics}
            onChange={(e) => change({ ...s, usageAnalytics: e.target.checked })}
          />{' '}
          Share optional usage statistics
        </label>
        <small>
          {s.localOnly ? 'Paused in local-only mode. ' : ''}Sends a random installation ID and version once
          per active day. Hashed records expire after 30 days. Excludes audio and text. Turn off to reset the
          ID.
        </small>
        <button
          type="button"
          className="button"
          onClick={() => {
            report('Checking GitHub…');
            void window.gupshup
              .request<string>('updates.check')
              .then(report)
              .catch(() => report('Update check unavailable.'));
          }}
        >
          Check and download update
        </button>
        {message && <small role="status">{message}</small>}
      </details>
      <label className="field">
        Local contact aliases
        <textarea
          rows={4}
          value={s.byteContacts}
          maxLength={6000}
          placeholder="Rahul | +919000000000 | rahul@example.com"
          onChange={(e) => change({ ...s, byteContacts: e.target.value })}
        />
        <small>
          One per line. Use name | international phone | email. Stored locally in settings. Check the
          recipient on each draft.
        </small>
      </label>
      <details>
        <summary>Reminders ({alarms.length})</summary>
        <small>Keep BolKe Type running for reminders. Missed reminders appear when it next opens.</small>
        {alarms.map((a) => (
          <div key={a.id}>
            <p>{a.value}</p>
            <small>{new Date(a.time).toLocaleString()}</small>
            <button
              onClick={() =>
                void window.gupshup.request<Alarm[]>('assistant.remove', { id: a.id }).then(update)
              }
            >
              Remove reminder
            </button>
          </div>
        ))}
      </details>
      <details>
        <summary>Optional direct sending</summary>
        <p>Every send requires a separate Windows confirmation. Leave these off to finish in your own app.</p>
        <label>
          <input
            type="checkbox"
            style={{ width: 'auto' }}
            checked={s.outlookSend}
            onChange={(e) => change({ ...s, outlookSend: e.target.checked })}
          />{' '}
          Send using classic Outlook’s default account
        </label>
        <label className="field">
          WhatsApp Business phone number ID
          <input
            inputMode="numeric"
            value={s.whatsappId}
            onChange={(e) => change({ ...s, whatsappId: e.target.value.replace(/[^0-9]/g, '') })}
          />
        </label>
        <label className="field">
          Graph API version
          <input
            value={s.whatsappVersion}
            onChange={(e) => change({ ...s, whatsappVersion: e.target.value })}
          />
        </label>
        <label className="field">
          Business access token
          <input
            type="password"
            autoComplete="off"
            placeholder={saved ? 'Saved locally' : 'Token'}
            value={token}
            onChange={(e) => updateToken(e.target.value)}
          />
        </label>
        <div className="row">
          <button className="button" disabled={!token.trim()} onClick={() => void storeToken(token.trim())}>
            Save token
          </button>
          {saved && <button onClick={() => void storeToken('')}>Remove token</button>}
        </div>
        <small>
          {feedback} Token changes apply immediately. Direct WhatsApp delivery requires cloud access and a
          configured Business account.
        </small>
      </details>
    </section>
  );
}
function Draft({ initial, settings }: { initial: MessageDraft; settings: Settings }) {
  const [d, set] = useState(initial);
  const [status, notify] = useState('');
  const [busy, wait] = useState(false);
  const [closed, close] = useState(false);
  if (closed) return <p>{status}</p>;
  const client = d.channel === 'email' ? 'email' : 'WhatsApp';
  const canSend = client === 'email' ? settings.outlookSend : !!settings.whatsappId && !settings.localOnly;
  async function review(direct = false) {
    wait(true);
    try {
      const ok = await window.gupshup.request<boolean>(direct ? 'assistant.send' : 'assistant.draft', d);
      notify(
        ok && direct
          ? 'Submitted to ' + client + '. Check the app for delivery status.'
          : ok
            ? 'Draft handed to ' + client + '. Check it there and press Send yourself.'
            : 'Cancelled. Nothing was sent.',
      );
      if (ok) close(true);
    } catch (e) {
      notify((e as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <section className="form-panel panel byte-draft">
      <h3>{client === 'email' ? 'Email' : client} draft</h3>
      <label className="field">
        {client === 'email' ? 'Recipient email' : 'Phone with country code'}
        <input value={d.to} onChange={(e) => set({ ...d, to: e.target.value })} />
      </label>
      {client === 'email' && (
        <label className="field">
          Subject
          <input
            aria-label="Subject"
            value={d.subject}
            onChange={(e) => set({ ...d, subject: e.target.value })}
          />
        </label>
      )}
      <label className="field">
        Message
        <textarea
          aria-label="Message"
          rows={5}
          value={d.body}
          onChange={(e) => set({ ...d, body: e.target.value })}
        />
      </label>
      <small>
        <ShieldCheck size={14} /> You’ll confirm the exact draft before sharing it with {client}. Nothing is
        sent without your approval.
      </small>
      <div className="row">
        <button
          className="button primary"
          disabled={busy || !d.to.trim() || !d.body.trim()}
          onClick={() => void review()}
        >
          Review draft <ArrowUpRight size={15} />
        </button>
        {canSend && (
          <button
            className="button"
            disabled={busy || !d.to.trim() || !d.body.trim()}
            onClick={() => void review(true)}
          >
            Review &amp; send…
          </button>
        )}
        <button
          className="button"
          disabled={busy}
          onClick={() => {
            close(true);
            notify('Draft discarded.');
          }}
        >
          Discard
        </button>
      </div>
      {status && <small role="status">{status}</small>}
    </section>
  );
}
export function AssistantPage({
  conversationStatus,
  handsFree,
  conversation,
  partial,
  settings,
  replies,
  clear,
  speaking,
  hold,
  configure,
  active,
}: {
  settings: Settings;
  handsFree: ReactNode;
  conversation: boolean;
  conversationStatus: string;
  partial: string;
  replies: ByteReply[];
  clear: () => void;
  speaking: boolean;
  hold: (mode: AssistantMode) => ReactNode;
  configure: () => void;
  active: boolean;
}) {
  const [mode, select] = useState<AssistantMode>(replies.at(-1)?.mode || 'chat');
  const [text, write] = useState('');
  const latest = useRef<HTMLElement>(null);
  const thread = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = thread.current;
    if (el && partial) el.scrollTop = el.scrollHeight;
  }, [partial]);
  useEffect(() => {
    if (replies.length) latest.current?.scrollIntoView({ block: 'nearest' });
  }, [replies.length]);
  const [busy, wait] = useState(false);
  const [error, notify] = useState('');
  async function ask() {
    if (!text.trim() || busy || active) return;
    notify('');
    wait(true);
    try {
      await window.gupshup.request('assistant.ask', { mode, text });
      write('');
    } catch (e) {
      notify((e as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <div className="byte-page">
      <section className="panel form-panel byte-compose">
        <div className="row byte-head">
          <div className="tabs">
            {(['chat', 'actions'] as const).map((m) => (
              <button
                key={m}
                disabled={busy || active || conversation}
                aria-pressed={mode === m}
                onClick={() => select(m)}
              >
                {m === 'chat' ? <MessageCircle size={15} /> : <AudioLines size={15} />}
                {m === 'chat' ? 'Chat' : 'Actions'}
              </button>
            ))}
          </div>
          {handsFree}
          {(busy || partial) && (
            <button className="button" onClick={() => void window.gupshup.request('assistant.cancel')}>
              Cancel request
            </button>
          )}
          {speaking && (
            <button className="button" onClick={() => void window.gupshup.request('assistant.stop')}>
              <VolumeX size={16} />
              Stop voice
            </button>
          )}
          <button className="button" onClick={configure}>
            Preferences
          </button>
        </div>

        <div className="dialog-space" ref={thread}>
          {replies.length === 0 && !partial && (
            <div className="byte-welcome">
              <div className="byte-icon" data-speaking={speaking}>
                <ByteArt
                  mood={
                    busy || conversationStatus === 'Byte is thinking…'
                      ? 'thinking'
                      : conversation
                        ? 'listening'
                        : active
                          ? 'done'
                          : 'idle'
                  }
                />
              </div>
              <h2>
                {conversation
                  ? conversationStatus.startsWith('No speech')
                    ? 'I can’t hear you yet'
                    : conversationStatus.startsWith('I missed')
                      ? 'Could you repeat that?'
                      : conversationStatus === 'Hearing you…'
                        ? 'I hear you'
                        : conversationStatus === 'Byte is thinking…'
                          ? 'I’m thinking…'
                          : 'I’m listening'
                  : active
                    ? 'Listening…'
                    : mode === 'chat'
                      ? 'What’s on your mind?'
                      : 'What can I do for you?'}
              </h2>
              <p>
                {conversation
                  ? conversationStatus.startsWith('No speech')
                    ? 'Check that your mic is unmuted. Test your input in Settings → General.'
                    : 'Say “end the conversation” or press Esc here to finish.'
                  : mode === 'chat'
                    ? 'Speak in English, Hindi or Hinglish.'
                    : 'Open apps, search the web or prepare a draft.'}
              </p>
            </div>
          )}
          {replies.length > 0 && (
            <div className="section-heading">
              <small>Recent conversation · This session</small>
              <button disabled={active || busy} onClick={clear}>
                Clear conversation
              </button>
            </div>
          )}
          <div aria-live="polite">
            {partial && (
              <article className="byte-exchange">
                <div>
                  <strong>Byte</strong>
                  <p>{partial}</p>
                </div>
              </article>
            )}
            {replies.map((r, i) => (
              <article ref={i === replies.length - 1 ? latest : undefined} key={i} className="byte-exchange">
                <p>{r.question}</p>
                <div>
                  <strong>Byte</strong>
                  <p>{r.answer}</p>
                  {r.draft && <Draft initial={r.draft} settings={settings} />}
                </div>
              </article>
            ))}
          </div>
        </div>
        <div className="byte-input">
          <textarea
            aria-label="Ask Byte"
            disabled={busy || conversation}
            maxLength={12000}
            rows={3}
            value={text}
            placeholder={
              mode === 'chat' ? 'Ask a question or request a task…' : 'What would you like Byte to do?'
            }
            onChange={(e) => write(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void ask();
              }
            }}
          />
          <div className="row">
            {!busy && !conversation && hold(mode)}
            <details className="examples">
              <summary>Examples</summary>
              <div>
                {(mode === 'chat'
                  ? ['What is my shortcut?', 'Which model am I using?', 'Where is my text?', 'Am I offline?']
                  : ['Open VS Code', 'Google kholo', 'Write an email requesting leave']
                ).map((q) => (
                  <button
                    key={q}
                    onClick={(e) => {
                      write(q);
                      e.currentTarget.closest('details')!.open = false;
                    }}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </details>
            <button
              className="button primary"
              disabled={busy || active || conversation || !text.trim()}
              onClick={() => void ask()}
            >
              {busy ? 'Working…' : mode === 'chat' ? 'Ask Byte' : 'Run action'}
            </button>
          </div>
          {error && (
            <small className="error" role="alert">
              {error}
            </small>
          )}
        </div>
      </section>
    </div>
  );
}
