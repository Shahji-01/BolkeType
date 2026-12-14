import fs from 'node:fs/promises';
import path from 'node:path';
export interface LogEntry {
  time: string;
  event: string;
  state?: string;
  duration?: number;
}
export class SafeLog {
  readonly recent: LogEntry[] = [];
  private pending = Promise.resolve();
  constructor(private directory: string) {}
  write(event: string, fields: Pick<LogEntry, 'state' | 'duration'> = {}) {
    const entry = { time: new Date().toISOString(), event, ...fields };
    this.recent.push(entry);
    if (this.recent.length > 100) this.recent.shift();
    this.pending = this.pending
      .then(async () => {
        await fs.mkdir(this.directory, { recursive: true });
        const file = path.join(this.directory, 'application.jsonl');
        const info = await fs.stat(file).catch(() => undefined);
        if (info && info.size > 1_000_000) await fs.writeFile(file, '');
        await fs.appendFile(file, `${JSON.stringify(entry)}\n`);
      })
      .catch(() => undefined);
  }
}
