import { afterEach, expect, it, vi } from 'vitest';
import { LocalService } from '../../electron/service';
import { microphoneIssue } from '../../../../packages/shared/desktopHelp';
import { Recorder } from '../../src/audio';
import { defaults } from '../../../../packages/shared/contracts';

vi.mock('electron', () => ({ app: {} }));
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
it('retries only interrupted local transcription, once', async () => {
  const engine = new LocalService();
  vi.spyOn(engine, 'start').mockResolvedValue();
  const fetch = vi
    .fn()
    .mockRejectedValueOnce(new TypeError('fetch failed'))
    .mockResolvedValueOnce(Response.json({ text: 'test' }))
    .mockRejectedValue(new TypeError('lost'));
  vi.stubGlobal('fetch', fetch);
  await expect(engine.call('transcribe')).resolves.toEqual({ text: 'test' });
  expect(fetch).toHaveBeenCalledTimes(2);
  await expect(engine.call('transcribe')).rejects.toThrow('lost');
  expect(fetch).toHaveBeenCalledTimes(4);
  await expect(engine.call('native.paste')).rejects.toThrow('lost');
  expect(fetch).toHaveBeenCalledTimes(5);
});
it('does not retry a cancelled decode or validation error', async () => {
  const service = new LocalService();
  vi.spyOn(service, 'start').mockResolvedValue();
  const abort = new AbortController();
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ detail: 'No audio' }, { status: 400 }))
    .mockImplementation(() => {
      abort.abort();
      return Promise.reject(new TypeError('cancelled'));
    });
  vi.stubGlobal('fetch', fetch);
  await expect(service.call('transcribe')).rejects.toThrow('No audio');
  await expect(service.call('transcribe', {}, abort.signal)).rejects.toThrow();
  expect(fetch).toHaveBeenCalledTimes(2);
});
it('releases the mic immediately and isolates a new recording from a slow context close', async () => {
  const tracks = [
    { stop: vi.fn(), onended: () => {} },
    { stop: vi.fn(), onended: () => {} },
  ];
  let index = 0;
  vi.stubGlobal('navigator', {
    mediaDevices: {
      getUserMedia: async () => {
        const track = tracks[index++];
        return { getAudioTracks: () => [track], getTracks: () => [track] };
      },
    },
  });
  vi.stubGlobal('window', { location: { href: 'file:///test/index.html' } });
  let close = () => {};
  const delayed = new Promise<void>((resolve) => {
    close = resolve;
  });
  const node = { connect: vi.fn(), gain: { value: 1 } };
  vi.stubGlobal(
    'AudioContext',
    class {
      sampleRate = 16000;
      audioWorklet = { addModule: async () => {} };
      createGain() {
        return node;
      }
      createMediaStreamSource() {
        return node;
      }
      resume() {}
      close() {
        return delayed;
      }
    },
  );
  const ports: { onmessage: (e: { data: Float32Array }) => void }[] = [];
  vi.stubGlobal(
    'AudioWorkletNode',
    class {
      port = { onmessage: (_e: { data: Float32Array }) => {} };
      constructor() {
        ports.push(this.port);
      }
      connect() {}
      disconnect() {}
    },
  );
  const recorder = new Recorder();
  const end = vi.fn();
  await recorder.start(defaults, vi.fn(), end);
  ports[0].onmessage({ data: new Float32Array(1600) });
  expect((await recorder.stop()).duration).toBe(0.1);
  expect(tracks[0].stop).toHaveBeenCalledOnce();
  await recorder.start(defaults, vi.fn(), end);
  tracks[0].onended();
  expect(end).not.toHaveBeenCalled();
  close();
  await delayed;
  ports[1].onmessage({ data: new Float32Array(3200) });
  tracks[1].onended();
  expect(end).toHaveBeenCalledWith(true);
  expect((await recorder.stop()).duration).toBe(0.2);
});
it('explains a disconnected device separately from a permission problem', () => {
  expect(microphoneIssue(new DOMException('', 'NotAllowedError'))).toContain('permission');
  expect(microphoneIssue(new DOMException('', 'OverconstrainedError'))).toContain('Reconnect');
});
