import { useEffect, useState } from 'react';
import { Search, ChevronRight, X } from 'lucide-react';
export const preferences = [
  ['General', 'Appearance, theme, companions, Switch, Dot, microphone, audio, sound, startup'],
  ['Shortcuts', 'Keyboard, keys, hold, push to talk, paste, insertion, clipboard, undo'],
  [
    'Byte',
    'Hands-free, background, conversation, chat, actions, reply language, Ollama, assistant, speaker, voice, Mira, WhatsApp, email',
  ],
  ['Speech', 'Recognition, Whisper, model downloads, CPU, GPU, device'],
  ['Tuning', 'Performance, speed, benchmark, voice calibration, accuracy, latency'],
  ['Privacy', 'Storage, history, retention, export, delete, cloud, local only'],
  ['Usage', 'Spending, limits, pricing, costs, budget, rates'],
  ['AI Modes', 'Clean, smart, verbatim, developer, formatting, writing style'],
  ['Providers', 'Connection, credentials, API key, enhancement, OpenAI, Groq'],
  ['Diagnostics', 'Health, logs, engine, restart, troubleshooting, updates'],
  ['Support & feedback', 'Donate, sponsor, coffee, help, contact, report'],
];
export const extraPages = preferences.slice(7).map(([title]) => title);
export function PreferencesNav({
  page,
  section,
  go,
}: {
  page: string;
  section: string;
  go: (page: string, section?: string) => void;
}) {
  const [query, set] = useState('');
  useEffect(() => set(''), [page, section]);
  const hits = preferences.filter((p) => p.join(' ').toLowerCase().includes(query.trim().toLowerCase()));
  function jump(name: string) {
    if (!name) return;
    set('');
    if (extraPages.includes(name)) go(name);
    else go('Settings', name);
  }
  return (
    <div className="preferences-nav">
      <div className="pref-tools">
        <label className="pref-search">
          <Search size={16} />
          <input
            placeholder="Find a setting…"
            aria-label="Find a setting"
            value={query}
            onChange={(e) => set(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.stopPropagation();
                set('');
              }
              if (e.key === 'Enter') jump(hits[0]?.[0]);
            }}
          />
        </label>
        {query && (
          <button className="button" aria-label="Clear search" onClick={() => set('')}>
            <X size={14} />
          </button>
        )}
      </div>
      {query.trim() && (
        <div className="pref-results">
          {hits.map(([name, terms]) => (
            <button key={name} onClick={() => jump(name)}>
              <span>
                <strong>{name}</strong>
                <small>{terms}</small>
              </span>
              <ChevronRight size={15} />
            </button>
          ))}
          {!hits.length && <p role="status">No settings found. Try “mic”, “paste” or “model”.</p>}
        </div>
      )}
      {page === 'Settings' && (
        <div className="tabs">
          {preferences.slice(0, 7).map(([name]) => (
            <button key={name} aria-pressed={section === name} onClick={() => jump(name)}>
              {name === 'Shortcuts' ? 'Shortcuts & insertion' : name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
