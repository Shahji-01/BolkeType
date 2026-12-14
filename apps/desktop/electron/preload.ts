import { contextBridge, ipcRenderer } from 'electron';
import type { AppEvent } from '../../../packages/shared/contracts';
contextBridge.exposeInMainWorld('gupshup', {
  request: async (action: string, data: unknown = {}) => {
    const reply = await ipcRenderer.invoke('gupshup:request', action, data);
    if (!reply.ok) throw new Error(reply.error);
    return reply.value;
  },
  subscribe: (handler: (event: AppEvent) => void) => {
    const listener = (_: unknown, event: AppEvent) => handler(event);
    ipcRenderer.on('gupshup:event', listener);
    return () => ipcRenderer.removeListener('gupshup:event', listener);
  },
});
