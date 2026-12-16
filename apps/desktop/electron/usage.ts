import { app } from 'electron';
import { randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync, rmSync } from 'node:fs';
import path from 'node:path';

let sending: AbortController | undefined;
export function reportUsage(settings: { usageAnalytics: boolean; localOnly: boolean }) {
  if (!app.isPackaged || process.env.GUPSHUP_TEST_DATA) return;
  const file = path.join(app.getPath('userData'), 'usage-id.json');
  if (!settings.usageAnalytics || settings.localOnly) {
    sending?.abort();
    if (!settings.usageAnalytics)
      try {
        rmSync(file, { force: true });
      } catch {
        /* Retry on next launch. */
      }
    return;
  }
  if (sending) return;
  const controller = new AbortController();
  sending = controller;
  void send(file, controller.signal)
    .catch(() => {})
    .finally(() => {
      sending = undefined;
    });
}
async function send(file: string, signal: AbortSignal) {
  const day = Math.floor((Date.now() + 19800000) / 86400000);
  let state = { id: randomUUID() as string, last: 0 };
  try {
    const saved = JSON.parse(readFileSync(file, 'utf8'));
    if (typeof saved.id === 'string' && /^[a-f0-9-]{36}$/.test(saved.id) && Number.isInteger(saved.last))
      state = { id: saved.id, last: saved.last };
  } catch {
    /* First opt-in */
  }
  if (state.last >= day) return;
  writeFileSync(file, JSON.stringify(state), { mode: 0o600 });
  const result = await fetch('https://bolketype.shahji.dev/api/metrics', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    redirect: 'error',
    signal: AbortSignal.any([signal, AbortSignal.timeout(5000)]),
    body: JSON.stringify({ kind: 'usage', label: app.getVersion(), id: state.id, first: state.last === 0 }),
  });
  if (result.ok && (await result.json()).ok === true && !signal.aborted)
    writeFileSync(file, JSON.stringify({ ...state, last: day }));
}
