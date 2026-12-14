import { describe, it, expect, vi, beforeEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { defaults, type ByteReply, type MessageDraft } from '../../../../packages/shared/contracts';
import { parseIntent, composeURL } from '../../electron/intents';
import type { Controller } from '../../electron/controller';
const mocks = vi.hoisted(() => ({ dialog: vi.fn(), open: vi.fn(), outlook: vi.fn(), business: vi.fn() }));
vi.mock('electron', () => ({
  app: { getPath: () => '.local/byte-test', getApplicationNameForProtocol: () => '' },
  dialog: { showMessageBox: mocks.dialog },
  shell: { openExternal: mocks.open, showItemInFolder: vi.fn() },
}));
vi.mock('../../electron/delivery', () => ({ sendBusiness: mocks.business, sendOutlook: mocks.outlook }));
import { Assistant } from '../../electron/assistant';
const email: MessageDraft = {
  channel: 'email',
  to: 'test@example.org',
  subject: 'Hello',
  body: 'Tomorrow at six',
};
const msg: MessageDraft = { ...email, channel: 'whatsapp', to: '+919000000000' };
const contacts = 'Rahul | +919000000000 | test@example.org\nराहुल | +919000000000 | test@example.org';
function fixture() {
  const settings = { ...structuredClone(defaults), byteContacts: contacts };
  const reply = vi.fn<(r: ByteReply) => void>();
  const answer = vi.fn().mockResolvedValue('Open Google');
  const assistant = new Assistant(
    {
      settings,
      answer,
      machine: { active: false },
      vault: { get: vi.fn().mockResolvedValue('test') },
    } as unknown as Controller,
    reply,
  );
  return { assistant, settings, reply, answer };
}
beforeEach(() => vi.clearAllMocks());
describe('Byte commands', () => {
  it.each([
    ['Open Google.', { kind: 'open', app: 'google' }],
    ['Hey Byte, could you please open V S Code?', { kind: 'open', app: 'code' }],
    ['वी एस कोड खोलो', { kind: 'open', app: 'code' }],
    ['Open WhatsApp', { kind: 'open', app: 'whatsapp' }],
    ['Open email', { kind: 'open', app: 'gmail' }],
    ['Open Google and search for React', { kind: 'search', value: 'React' }],
    ['Search on Google for local food', { kind: 'search', value: 'local food' }],
    ['Search for local food on Google', { kind: 'search', value: 'local food' }],
    ['Create a file called notes dot txt', { kind: 'file', value: 'notes.txt', code: false }],
    ['Open VS Code and create a file called main.py', { kind: 'file', value: 'main.py', code: true }],
    [
      'Open WhatsApp and send a message to Rahul saying Hello',
      { kind: 'draft', draft: { to: msg.to, body: 'Hello' } },
    ],
    ['Google kholo', { kind: 'open', app: 'google' }],
    ['गूगल खोलो।', { kind: 'open', app: 'google' }],
    ['Open my last VS Code project', { kind: 'open', app: 'code' }],
    ['WhatsApp kholo', { kind: 'open', app: 'whatsapp' }],
    ['Search for React tutorials', { kind: 'search', value: 'React tutorials' }],
    ['Google pe React search karo', { kind: 'search', value: 'React' }],
    ['चाय की रेसिपी सर्च करो', { kind: 'search', value: 'चाय की रेसिपी' }],
    ['आवाज़ बढ़ाओ', { kind: 'volume', direction: 'up' }],
    ['volume kam karo', { kind: 'volume', direction: 'down' }],
    ['Take a screenshot', { kind: 'screenshot' }],
    ['Create a folder called Projects', { kind: 'folder', value: 'Projects' }],
    ['Explain: x = 1', { kind: 'explain', value: 'x = 1' }],
    ['yes', { kind: 'unknown' }],
    ['हाँ', { kind: 'unknown' }],
    ['Remind me at 6 PM', { kind: 'remind' }],
    ['दस मिनट में याद दिलाना', { kind: 'remind' }],
    [
      'WhatsApp pe Rahul ko message kar ki main 10 minute late aaunga',
      { kind: 'draft', draft: { to: msg.to, body: 'main 10 minute late aaunga' } },
    ],
    ['राहुल को मैसेज भेजो कि मैं देर से आऊंगा', { kind: 'draft', draft: { to: msg.to, body: 'मैं देर से आऊंगा' } }],
    ['Send Rahul a message that I am late', { kind: 'draft', draft: { to: msg.to, body: 'I am late' } }],
    ['Email Rahul saying hello', { kind: 'draft', draft: { to: email.to, body: 'hello' } }],
  ] as const)('understands %s', (q, want) => expect(parseIntent(q, contacts)).toMatchObject(want));
  it('does not guess ambiguous contacts or accept recipient injection', () => {
    expect(parseIntent('Message Rahul saying Hi', contacts + '\n' + contacts)).toMatchObject({
      draft: { to: '' },
    });
    expect(() => composeURL({ ...email, to: 'x@example.org?bcc=other@example.org' })).toThrow();
    expect(() => composeURL({ ...email, subject: 'A\r\nBcc: X' })).toThrow();
    expect(composeURL({ ...msg, body: 'दो & more' })).toContain('%26');
  });
  it('uses Byte’s local model independently and clears context on model changes', async () => {
    const { assistant, settings, answer } = fixture();
    settings.byteOllamaModel = 'qwen3:4b-instruct';
    settings.byteVoice = 'Piper · Rohan (Hindi) + Ryan (English)';
    await assistant.run('chat', 'Rainbow kya hai?');
    expect(answer.mock.calls[0][1]).toContain('Devanagari');
    settings.byteOllamaModel = 'other-local-model';
    await assistant.run('chat', 'पेड़ हरे क्यों होते हैं?');
    expect(answer.mock.calls[1][3]).toEqual([]);
    expect(settings.enhancementProvider).toBe('none');
    assistant.dispose();
  });
  it('never executes model output and honors the selected chat policy', async () => {
    const { assistant, settings, answer } = fixture();
    settings.enhancementProvider = 'ollama';
    settings.bytePermission = 'ask';
    await assistant.run('chat', 'What is a search engine?');
    await assistant.run('chat', 'what about the next one?');
    expect(answer.mock.calls[1][3]).toContain('What is a search engine?');
    expect(mocks.open).not.toHaveBeenCalled();
    expect(mocks.dialog).not.toHaveBeenCalled();
    mocks.dialog.mockResolvedValueOnce({ response: 0 });
    await assistant.run('chat', 'open Google');
    expect(mocks.open).not.toHaveBeenCalled();
    expect(mocks.dialog).toHaveBeenCalledOnce();
    mocks.dialog.mockClear();
    settings.bytePermission = 'automatic';
    await assistant.run('chat', 'open Google');
    await assistant.run('chat', 'open WhatsApp');
    await assistant.run('chat', 'search for tea on Google');
    await assistant.run('chat', 'open email');
    await assistant.run('actions', 'Google kholo');
    await assistant.run('actions', 'Google pe coffee search karo');
    expect(mocks.dialog).not.toHaveBeenCalled();
    expect(mocks.open.mock.calls.map(([url]) => url)).toEqual([
      'https://www.google.com/',
      'https://web.whatsapp.com/',
      'https://www.google.com/search?q=tea',
      'https://mail.google.com/',
      'https://www.google.com/',
      'https://www.google.com/search?q=coffee',
    ]);
    expect(answer).toHaveBeenCalledTimes(2);
    assistant.dispose();
  });
  it('creates files only after approval and never overwrites or traverses', async () => {
    const { assistant, reply } = fixture();
    fs.mkdirSync('.local/byte-test', { recursive: true });
    const name = randomUUID() + '.txt',
      target = path.join('.local/byte-test', name);
    try {
      await assistant.run('chat', 'Create a file called ../escape.txt');
      expect(mocks.dialog).not.toHaveBeenCalled();
      mocks.dialog.mockResolvedValueOnce({ response: 0 }).mockResolvedValue({ response: 1 });
      await assistant.run('chat', 'Create a file named ' + name);
      expect(fs.existsSync(target)).toBe(false);
      await assistant.run('chat', 'Create a file named ' + name);
      expect(fs.readFileSync(target, 'utf8')).toBe('');
      fs.writeFileSync(target, 'keep');
      await assistant.run('chat', 'Create a file named ' + name);
      expect(reply.mock.calls.at(-1)?.[0].answer).toContain('unchanged');
      expect(fs.readFileSync(target, 'utf8')).toBe('keep');
    } finally {
      fs.rmSync(target, { force: true });
    }
    assistant.dispose();
  });
  it.each(['chat', 'actions'] as const)(
    'always requires confirmation with automatic %s commands',
    async (mode) => {
      const { assistant, settings } = fixture();
      settings.bytePermission = 'automatic';
      settings.localOnly = false;
      settings.outlookSend = true;
      settings.whatsappId = '123456';
      await assistant.run(mode, 'message Rahul saying hello');
      await assistant.run(mode, 'yes');
      expect(mocks.dialog).not.toHaveBeenCalled();
      mocks.dialog.mockResolvedValue({ response: 0 });
      await assistant.run(mode, 'Message Rahul saying please call after the search');
      expect(mocks.open).not.toHaveBeenCalled();
      for (const d of [email, msg])
        for (const direct of [false, true]) expect(await assistant.draft(d, direct)).toBe(false);
      expect(mocks.dialog).toHaveBeenCalledTimes(4);
      expect(mocks.dialog.mock.calls[1][0]).toMatchObject({
        defaultId: 0,
        cancelId: 0,
        detail: expect.stringContaining(email.body),
      });
      expect(mocks.open).not.toHaveBeenCalled();
      expect(mocks.outlook).not.toHaveBeenCalled();
      expect(mocks.business).not.toHaveBeenCalled();
      mocks.dialog.mockResolvedValue({ response: 1 });
      await assistant.draft(email, true);
      await assistant.draft(msg, true);
      expect(mocks.outlook).toHaveBeenCalledExactlyOnceWith(email);
      expect(mocks.business).toHaveBeenCalledTimes(1);
      expect(mocks.dialog).toHaveBeenCalledTimes(6);
      assistant.dispose();
    },
  );
  it('rejects direct delivery by default and all handoffs in restricted mode', async () => {
    const { assistant, settings } = fixture();
    await expect(assistant.draft(msg, true)).rejects.toThrow();
    await expect(assistant.draft(email, true)).rejects.toThrow();
    settings.bytePermission = 'restricted';
    await expect(assistant.draft(email)).rejects.toThrow();
    await assistant.run('actions', 'open google');
    expect(mocks.open).not.toHaveBeenCalled();
    assistant.dispose();
  });
});
