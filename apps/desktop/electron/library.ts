import { safeStorage, app } from 'electron';
import path from 'node:path';
import fs from 'node:fs';
import { randomUUID } from 'node:crypto';
type Note = { id: string; title: string; text: string; date: string };
export function library(d: { action: string; title?: string; text?: string; id?: string }) {
  if (!safeStorage.isEncryptionAvailable()) throw Error('Windows encryption unavailable.');
  const file = path.join(app.getPath('userData'), 'studio-library.bin');
  let items: Note[] = fs.existsSync(file) ? JSON.parse(safeStorage.decryptString(fs.readFileSync(file))) : [];
  if (d.action === 'list') return items;
  if (d.action === 'delete') items = items.filter((x) => x.id !== d.id);
  else {
    if (!d.text?.trim() || !d.title?.trim()) throw Error('Add a title and some text.');
    if (items.length >= 200) throw Error('Remove an old item before saving another.');
    items.unshift({ id: randomUUID(), title: d.title, text: d.text, date: new Date().toISOString() });
  }
  fs.writeFileSync(file + '.tmp', safeStorage.encryptString(JSON.stringify(items)));
  fs.renameSync(file + '.tmp', file);
  return items;
}
