import { it, expect, vi } from 'vitest';
import { reportUsage } from '../../electron/usage';
const disk = vi.hoisted(() => ({ value: '' }));
vi.mock('electron', () => ({
  app: { isPackaged: true, getPath: () => '/testing', getVersion: () => '0.15.0' },
}));
vi.mock('node:fs', () => ({
  readFileSync: () => disk.value,
  writeFileSync: (_: string, data: string) => {
    disk.value = data;
  },
  rmSync: () => {
    disk.value = '';
  },
}));
it('sends only on opt-in, deduplicates daily and forgets the device on opt-out', async () => {
  const post = vi.fn(async (_url: string, _init: RequestInit) => Response.json({ ok: true }));
  vi.stubGlobal('fetch', post);
  vi.stubEnv('GUPSHUP_TEST_DATA', '');
  const enabled = { usageAnalytics: true, localOnly: false };
  try {
    reportUsage({ ...enabled, usageAnalytics: false });
    reportUsage({ ...enabled, localOnly: true });
    expect(post).not.toHaveBeenCalled();
    reportUsage(enabled);
    await vi.waitFor(() => expect(JSON.parse(disk.value).last).toBeGreaterThan(0));
    reportUsage(enabled);
    expect(post).toHaveBeenCalledTimes(1);
    const data = JSON.parse(String(post.mock.calls[0][1].body));
    expect(data).toEqual({ id: expect.any(String), kind: 'usage', label: '0.15.0', first: true });
    reportUsage({ ...enabled, usageAnalytics: false });
    expect(disk.value).toBe('');
  } finally {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  }
});
