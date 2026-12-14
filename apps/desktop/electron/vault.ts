import { safeStorage } from 'electron';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { ProviderId } from '../../../packages/shared/contracts';

export class Vault {
  constructor(private directory: string) {}
  private file(provider: ProviderId | 'whatsapp') {
    return path.join(this.directory, `key-${provider}.bin`);
  }
  async set(provider: ProviderId | 'whatsapp', key: string): Promise<void> {
    if (!key) {
      await fs.rm(this.file(provider), { force: true });
      return;
    }
    if (!safeStorage.isEncryptionAvailable())
      throw new Error('Windows secure credential storage is unavailable.');
    await fs.mkdir(this.directory, { recursive: true });
    await fs.writeFile(this.file(provider), safeStorage.encryptString(key), { mode: 0o600 });
  }
  async get(provider: ProviderId | 'whatsapp'): Promise<string> {
    if (!safeStorage.isEncryptionAvailable()) throw new Error('Secure credential storage is unavailable.');
    try {
      return safeStorage.decryptString(await fs.readFile(this.file(provider)));
    } catch {
      throw new Error(`Save an API key for ${provider} in Providers.`);
    }
  }
  async has(provider: ProviderId | 'whatsapp'): Promise<boolean> {
    try {
      await fs.access(this.file(provider));
      return true;
    } catch {
      return false;
    }
  }
}
