import { useState } from 'react';
import { profileFrom, executable, type Profile } from '../../../packages/shared/personal';
import type { StudioSettings } from '../../../packages/shared/studio';
export function WritingTwin({
  settings,
  save,
}: {
  settings: StudioSettings;
  save: (s: StudioSettings) => Promise<void>;
}) {
  const [sample, write] = useState(''),
    [draft, edit] = useState(() => profileFrom('')),
    [original, pick] = useState('');
  const profiles = settings.profiles;
  const conflict = profiles.some(
    (p) =>
      p.name !== original &&
      (p.name.toLowerCase() === draft.name.trim().toLowerCase() ||
        (!!draft.app.trim() && executable(p.app) === executable(draft.app))),
  );
  function reset() {
    edit(profileFrom(''));
    pick('');
    write('');
  }
  function store() {
    const name = draft.name.trim(),
      app = draft.app.trim();
    void save({
      ...settings,
      profiles: [{ ...draft, name, app }, ...profiles.filter((p) => p.name !== original)],
      activeProfile: !app ? name : settings.activeProfile === original ? '' : settings.activeProfile,
    });
    reset();
  }
  function field<K extends 'tone' | 'emoji' | 'language' | 'punctuation'>(
    key: K,
    label: string,
    options: Profile[K][],
  ) {
    return (
      <label>
        {label}
        <select value={draft[key]} onChange={(e) => edit({ ...draft, [key]: e.target.value })}>
          {options.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
      </label>
    );
  }
  return (
    <article>
      <div className="studio-heading">
        <h2>Writing Twin</h2>
        <button className="button" onClick={reset}>
          New profile
        </button>
      </div>
      <p>
        Learn from a message you choose. Only the style settings below are saved. Use a downloaded Byte Ollama
        model and Original writing style. Drafts always open for review.
      </p>
      {profiles.map((p) => (
        <div key={p.name} className="studio-line">
          <strong>{p.name}</strong>
          <small>
            {p.app || (settings.activeProfile === p.name ? 'Default' : 'Manual')} · {p.tone} · {p.language}
          </small>
          {!p.app && (
            <button
              className="button"
              onClick={() =>
                void save({ ...settings, activeProfile: settings.activeProfile === p.name ? '' : p.name })
              }
            >
              {settings.activeProfile === p.name ? 'Turn off' : 'Use by default'}
            </button>
          )}
          <button
            className="button"
            onClick={() => {
              pick(p.name);
              edit(p);
              write('');
            }}
          >
            Edit profile
          </button>
          <button
            className="button"
            onClick={() => {
              if (confirm('Delete ' + p.name + '?')) {
                void save({
                  ...settings,
                  profiles: profiles.filter((x) => x !== p),
                  activeProfile: settings.activeProfile === p.name ? '' : settings.activeProfile,
                });
                reset();
              }
            }}
          >
            Delete profile
          </button>
        </div>
      ))}
      <div className="studio-pair">
        <label>
          Profile name
          <input
            value={draft.name}
            maxLength={45}
            onChange={(e) => edit({ ...draft, name: e.target.value })}
          />
        </label>
        <label>
          Automatic in app (optional)
          <input
            placeholder="WhatsApp.exe"
            maxLength={90}
            value={draft.app}
            onChange={(e) => edit({ ...draft, app: e.target.value })}
          />
        </label>
      </div>
      <label>
        Writing sample
        <textarea
          rows={3}
          value={sample}
          maxLength={6000}
          onChange={(e) => write(e.target.value)}
          placeholder="Paste a few sentences you wrote…"
        />
      </label>
      <button
        className="button"
        disabled={sample.trim().length < 15}
        onClick={() => {
          edit({ ...profileFrom(sample, draft.name, draft.app), language: draft.language });
          write('');
        }}
      >
        Learn style and clear sample
      </button>
      <div className="studio-pair">
        {field('tone', 'Tone', ['Neutral', 'Professional', 'Conversational'])}
        {field('language', 'Output', ['Keep language', 'Professional English', 'Hinglish', 'Hindi'])}
        {field('emoji', 'Emoji', ['Avoid', 'Occasional', 'Frequent'])}
        {field('punctuation', 'Punctuation', ['Natural', 'Minimal', 'Expressive'])}
      </div>
      <label>
        Target sentence length · {draft.length} words
        <input
          type="range"
          min="3"
          max="40"
          value={draft.length}
          onChange={(e) => edit({ ...draft, length: Number(e.target.value) })}
        />
      </label>
      {conflict && <small>Choose a different name or edit the existing app profile.</small>}
      <button
        className="button primary"
        disabled={conflict || !draft.name.trim() || (!original && profiles.length >= 20)}
        onClick={store}
      >
        {draft.app.trim() ? 'Save app profile' : 'Save as default profile'}
      </button>
      <small>App profiles override the default. Private dictation skips all profiles.</small>
    </article>
  );
}
