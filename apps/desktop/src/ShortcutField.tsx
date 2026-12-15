import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Keyboard, Pencil, X } from 'lucide-react';
import type { Settings } from '../../../packages/shared/contracts';

const names = {
  handsFreeShortcut: 'Toggle hands-free',
  rewriteShortcut: 'Magic Rewrite',
  centerShortcut: 'Command palette',
  undoShortcut: 'Undo recent insertion',
  shortcut: 'Main dictation shortcut',
  pushShortcut: 'Extra push-to-talk shortcut (optional)',
  chatShortcut: 'Byte Chat',
  actionShortcut: 'Byte Actions',
  openShortcut: 'Open main window',
  pasteShortcut: 'Paste last result',
};
type Binding = keyof typeof names;
const canonical = (key: string) =>
  key
    .toLowerCase()
    .replace(/commandorcontrol|cmdorctrl|ctrl/g, 'control')
    .split('+')
    .sort()
    .join('+');
const otherKeys: Record<string, string> = {
  ArrowLeft: 'Left',
  ArrowRight: 'Right',
  ArrowUp: 'Up',
  ArrowDown: 'Down',
  Backspace: 'Backspace',
  Delete: 'Delete',
  Insert: 'Insert',
  Home: 'Home',
  End: 'End',
  PageUp: 'PageUp',
  PageDown: 'PageDown',
  Enter: 'Return',
  Comma: ',',
  Period: '.',
  Minus: '-',
  Equal: '=',
  BracketLeft: '[',
  BracketRight: ']',
  Slash: '/',
  Backslash: '\\',
  Semicolon: ';',
  Quote: "'",
  Backquote: '`',
};
function modifiers(e: KeyboardEvent) {
  return [e.ctrlKey && 'Control', e.altKey && 'Alt', e.shiftKey && 'Shift', e.metaKey && 'Super'].filter(
    Boolean,
  ) as string[];
}
function keyName(code: string, hold: boolean) {
  if (code === 'Space' || /^F([1-9]|1\d|2[0-4])$/.test(code)) return code;
  if (/^Key[A-Z]$|^Digit[0-9]$/.test(code)) return code.slice(-1);
  return hold ? undefined : otherKeys[code];
}
function suspend(active: boolean) {
  return window.gupshup.request('shortcut.capture', { active });
}
export function ShortcutField({
  binding,
  draft,
  change,
}: {
  binding: Binding;
  draft: Settings;
  change: (v: string) => void;
}) {
  const [active, setActive] = useState(false);
  const [preview, setPreview] = useState('');
  const [error, setError] = useState('');
  const capturing = useRef(false);
  const pending = useRef<{ key: string; value: string } | undefined>(undefined);
  const optional = [
    'pushShortcut',
    'chatShortcut',
    'actionShortcut',
    'rewriteShortcut',
    'handsFreeShortcut',
    'centerShortcut',
    'undoShortcut',
  ].includes(binding);
  const hold = optional || (binding === 'shortcut' && draft.shortcutMode === 'hold');
  const label = names[binding];
  const value = draft[binding];
  function finish() {
    if (!capturing.current) return;
    capturing.current = false;
    pending.current = undefined;
    setActive(false);
    setPreview('');
    setError('');
    void suspend(false).catch(() => setError('Unable to restore shortcuts. Reopen the app.'));
  }
  useEffect(() => {
    window.addEventListener('blur', finish);
    return () => {
      window.removeEventListener('blur', finish);
      if (capturing.current) void suspend(false).catch(() => undefined);
    };
  }, []);
  function begin() {
    if (capturing.current) return finish();
    capturing.current = true;
    setActive(true);
    setError('');
    void suspend(true).catch((e) => {
      finish();
      setError(e.message);
    });
  }
  function down(e: KeyboardEvent<HTMLButtonElement>) {
    if (!active || e.key === 'Tab') return;
    e.preventDefault();
    e.stopPropagation();
    if (e.key === 'Escape') return finish();
    if (e.repeat || pending.current) return;
    if (optional && (e.key === 'Delete' || e.key === 'Backspace') && !modifiers(e).length) {
      change('');
      finish();
      return;
    }
    const mods = modifiers(e);
    setPreview(mods.join('+'));
    setError('');
    if (['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) return;
    const key = keyName(e.code, hold);
    if (!key || (hold && e.metaKey) || (!mods.length && (hold || !/^F\d+$/.test(key)))) {
      setError(
        hold
          ? 'Hold Ctrl, Alt or Shift and press a letter, number, Space or F1–F24.'
          : 'Use a modifier with another key, or press a function key.',
      );
      return;
    }
    const next = [...mods, key].join('+');
    const conflict = (Object.keys(names) as Binding[]).find(
      (k) => k !== binding && canonical(draft[k]) === canonical(next),
    );
    if (conflict) {
      setError('Already assigned to ' + names[conflict] + '. Try another combination.');
      return;
    }
    pending.current = { key: e.code, value: next };
    setPreview(next);
  }
  function up(e: KeyboardEvent<HTMLButtonElement>) {
    if (!active || e.key === 'Tab') return;
    e.preventDefault();
    if (!pending.current) setPreview(modifiers(e).join('+'));
    else if (pending.current.key === e.code) {
      change(pending.current.value);
      finish();
    }
  }
  const shown = active ? preview : value;
  return (
    <div className="field shortcut-field">
      <span>{label}</span>
      <div className="shortcut-row">
        <button
          type="button"
          aria-label={label}
          className="shortcut-picker"
          aria-pressed={active}
          onClick={begin}
          onBlur={finish}
          onKeyDown={down}
          onKeyUp={up}
        >
          <Keyboard size={17} />
          <span className="shortcut-chord">
            {shown
              ? shown
                  .split('+')
                  .map((key, i) => (
                    <kbd key={i}>
                      {key.replace(/CommandOrControl|Control/, 'Ctrl').replace('Super', 'Win')}
                    </kbd>
                  ))
              : active
                ? 'Press keys…'
                : 'Set shortcut'}
          </span>
          {active ? <span>Esc</span> : <Pencil size={14} />}
        </button>
        {optional && value && (
          <button
            type="button"
            className="shortcut-clear"
            aria-label={binding === 'pushShortcut' ? 'Clear extra push-to-talk shortcut' : 'Clear ' + label}
            title="Clear shortcut"
            onClick={() => change('')}
          >
            <X size={16} />
          </button>
        )}
      </div>
      <small role="status" className={error ? 'shortcut-error' : ''}>
        {error || (active ? 'Press the keys together. Esc cancels.' : '')}
      </small>
    </div>
  );
}
