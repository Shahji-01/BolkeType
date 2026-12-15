import { app, safeStorage } from 'electron';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

let current = '';
const root = () => path.join(app.getPath('userData'), 'recording-recovery');
function file(id: string) {
  if (!/^[\da-f-]{36}$/.test(id)) throw Error('Invalid recording.');
  return path.join(root(), id + '.bin');
}
export function listRecovery() {
  if (!fs.existsSync(root())) return [];
  for (const name of fs.readdirSync(root()))
    if (/^[\da-f-]{36}\.bin\.tmp$/.test(name)) fs.rmSync(path.join(root(), name), { force: true });
  const items = fs
    .readdirSync(root())
    .filter((n) => /^[\da-f-]{36}\.bin$/.test(n))
    .map((n) => {
      const id = n.slice(0, -4);
      return { id, date: fs.statSync(file(id)).mtimeMs };
    })
    .sort((a, b) => b.date - a.date);
  return items.filter(({ id, date }, index) => {
    if (index >= 4 || Date.now() - date > 86400000) {
      fs.rmSync(file(id), { force: true });
      return false;
    }
    return true;
  });
}
export function clearRecovery(id?: string) {
  if (id) fs.rmSync(file(id), { force: true });
  else for (const item of listRecovery()) clearRecovery(item.id);
  if (!id || id === current) current = '';
}
export function finishCheckpoint() {
  if (current) clearRecovery(current);
}
export function beginCheckpoint() {
  current = '';
}
export function checkpoint(audio: ArrayBuffer) {
  if (!safeStorage.isEncryptionAvailable()) throw Error('Windows encryption unavailable.');
  fs.mkdirSync(root(), { recursive: true });
  current ||= randomUUID();
  const name = file(current);
  const tmp = name + '.tmp';
  try {
    fs.writeFileSync(tmp, safeStorage.encryptString(Buffer.from(audio).toString('base64')));
    fs.renameSync(tmp, name);
  } finally {
    fs.rmSync(tmp, { force: true });
  }
  listRecovery();
}
export function recover(id: string) {
  if (!listRecovery().some((item) => item.id === id)) throw Error('Recording expired.');
  return safeStorage.decryptString(fs.readFileSync(file(id)));
}
