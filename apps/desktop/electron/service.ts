import { spawn, type ChildProcess } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import { app } from 'electron';
import { setTimeout as delay } from 'node:timers/promises';

export class LocalService {
  private child?: ChildProcess;
  private port = 0;
  private lastSpeech = 0;
  get speechIdleMs() {
    return this.lastSpeech ? Date.now() - this.lastSpeech : 0;
  }
  private token = '';
  private starting?: Promise<void>;
  private stopping = false;
  async start(): Promise<void> {
    if (this.port && this.child && !this.child.killed) return;
    if (this.starting) return this.starting;
    this.starting = this.launch().finally(() => {
      this.starting = undefined;
    });
    return this.starting;
  }
  private async launch(): Promise<void> {
    this.stopping = false;
    this.token = randomBytes(32).toString('hex');
    const root = app.isPackaged ? process.resourcesPath : app.getAppPath();
    const executable = app.isPackaged
      ? path.join(root, 'ai-engine', 'gupshup-engine.exe')
      : path.join(root, '.venv', 'Scripts', 'python.exe');
    if (!fs.existsSync(executable))
      throw new Error('Python engine missing. Run the setup instructions in README.md.');
    const args = app.isPackaged ? [] : [path.join(root, 'services', 'ai-engine', 'main.py')];
    const child = spawn(executable, args, {
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: {
        ...process.env,
        ...(app.isPackaged &&
        !fs.existsSync(path.join(root, 'ai-engine/_internal/nvidia/cublas/bin/cublas64_12.dll'))
          ? { CUDA_VISIBLE_DEVICES: '-1' }
          : {}),
        GUPSHUP_PARENT_PID: String(process.pid),
        GUPSHUP_SESSION_TOKEN: this.token,
        GUPSHUP_DATA_DIR: app.getPath('userData'),
        PYTHONUNBUFFERED: '1',
        HF_HUB_DISABLE_TELEMETRY: '1',
        DO_NOT_TRACK: '1',
      },
    });
    this.child = child;
    child.stderr?.on('data', () => {
      /* Raw provider/native logs may contain private data; do not forward them. */
    });
    await new Promise<void>((resolve, reject) => {
      let lines = '';
      const timer = setTimeout(() => {
        child.kill();
        reject(new Error('Local engine startup timed out.'));
      }, 60000);
      child.stdout?.on('data', (chunk: Buffer) => {
        lines += chunk.toString();
        const parts = lines.split('\n');
        lines = parts.pop() ?? '';
        for (const line of parts) {
          try {
            const msg = JSON.parse(line);
            if (msg.event === 'ready' && Number.isInteger(msg.port)) {
              this.port = msg.port;
              clearTimeout(timer);
              resolve();
            }
          } catch {
            /* Ignore nonprotocol lines. */
          }
        }
      });
      child.once('error', () => {
        clearTimeout(timer);
        reject(new Error('Cannot start the local engine.'));
      });
      child.once('exit', () => {
        clearTimeout(timer);
        if (this.child === child) this.port = 0;
        if (!this.stopping) reject(new Error('Local engine exited. Restart it from Diagnostics.'));
      });
    });
  }
  async call<T = unknown>(action: string, data: unknown = {}, signal?: AbortSignal): Promise<T> {
    await this.start();
    if (['preview', 'transcribe', 'model.warm'].includes(action)) this.lastSpeech = Date.now();
    if (action === 'model.unload') this.lastSpeech = 0;
    const request = () =>
      fetch(`http://127.0.0.1:${this.port}/rpc`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${this.token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, data }),
        signal: AbortSignal.any([
          ...(signal ? [signal] : []),
          AbortSignal.timeout(action === 'health' ? 8000 : 240000),
        ]),
      });
    const response = await request().catch(async (error) => {
      // Only repeat local recognition. Never replay writes, app actions or input dispatch.
      if (action !== 'transcribe' || !(error instanceof TypeError) || signal?.aborted || this.stopping)
        throw error;
      const child = this.child;
      await delay(180, undefined, { signal });
      if (this.stopping) throw error;
      if (this.child === child && child?.exitCode != null) this.port = 0;
      await this.start();
      signal?.throwIfAborted();
      return request();
    });
    if (!response.ok) {
      const result = (await response.json()) as { detail?: string };
      throw new Error(
        typeof result.detail === 'string' ? result.detail : 'Local engine rejected the request.',
      );
    }
    return response.json() as Promise<T>;
  }
  async stop(): Promise<void> {
    this.stopping = true;
    const child = this.child;
    this.child = undefined;
    this.port = 0;
    if (child && child.exitCode === null)
      await new Promise<void>((resolve) => {
        child.once('exit', () => resolve());
        child.kill();
        setTimeout(resolve, 3000).unref();
      });
  }
  async restart() {
    await this.stop();
    await this.start();
  }
}
