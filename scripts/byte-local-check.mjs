import { _electron as electron } from 'playwright';
import path from 'node:path';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const version = JSON.parse(fs.readFileSync('package.json', 'utf8')).version;
const executablePath = path.resolve('release', version, 'win-unpacked', 'BolKe Type.exe');
fs.mkdirSync('.local', { recursive: true });
const folder = fs.mkdtempSync(path.resolve('.local/byte-check-'));
const docs = path.join(folder, 'Documents');
fs.mkdirSync(docs);
const model = process.env.BYTE_TEST_MODEL || 'byte-gemma:latest';
async function launch() {
  const app = await electron.launch({
    executablePath,
    env: { ...process.env, GUPSHUP_TEST_DATA: folder },
    timeout: 60000,
  });
  try {
    let page;
    for (let i = 0; i < 120 && !page; i++) {
      await new Promise((r) => setTimeout(r, 350));
      page = app.windows().find((p) => p.url().startsWith('file:') && !p.url().includes('#'));
    }
    await page.locator('.onboarding,.app-shell').first().waitFor({ timeout: 50000 });
    await app.evaluate(({ app, dialog, shell }, dir) => {
      app.setPath('documents', dir);
      dialog.showMessageBox = async (o) => ({
        response: ['Allow Byte to do this?', 'Change this file in Documents?'].includes(o.message) ? 1 : 0,
      });
      shell.showItemInFolder = () => {};
      shell.openExternal = async () => {
        throw Error('Unexpected external link');
      };
    }, docs);
    const call = (action, payload = {}) =>
      page.evaluate(([a, d]) => window.gupshup.request(a, d), [action, payload]);
    const ask = (text) => call('assistant.ask', { mode: 'chat', text });
    return { app, page, call, ask };
  } catch (e) {
    await app.close();
    throw e;
  }
}
let ctx = await launch();
try {
  const { page, call, ask } = ctx;
  const { settings } = await call('init');
  await call('settings.save', {
    ...settings,
    byteOllamaModel: model,
    localOnly: true,
    byteRemember: true,
    byteSpeak: false,
    timeoutSeconds: 180,
    maxOutput: 300,
    byteLanguage: 'en',
    onboarded: true,
    chatShortcut: '',
    actionShortcut: '',
    shortcut: 'Control+Shift+F10',
    openShortcut: 'Control+Shift+F11',
    pasteShortcut: 'Control+Shift+F12',
    pushShortcut: '',
  });
  await page.reload();
  await page.getByRole('button', { name: 'Byte', exact: true }).click();
  for (const [style, text] of [
    ['Professional English', 'Kal 5 PM tak project complete kar dena.'],
    ['Developer prompt', 'Ek responsive login page banao with Google login.'],
  ]) {
    const response = await call('studio.transform', { text, style });
    assert.ok(response.trim().length > 5);
    if (style === 'Professional English') assert.match(response, /tomorrow/i);
    console.log(style, response.slice(0, 170));
  }
  const apps = await call('assistant.apps');
  assert.ok(apps.length > 0);
  console.log('Installed app entries', apps.length);
  await ask('Create a folder called Projects, then create a Python file called example');
  assert.ok(fs.existsSync(path.join(docs, 'example.py')));
  await ask('Rename it to sample.py then move it to Projects');
  assert.ok(fs.existsSync(path.join(docs, 'Projects', 'sample.py')));
  console.log('Create, rename, move passed');
  await ask('Remember that I like brief replies');
  await page.evaluate(() => {
    window.parts = [];
    window.gupshup.subscribe((e) => {
      if (e.type === 'assistant.partial') window.parts.push(e.text);
    });
  });
  await ask('My favorite fruit is mango. Repeat the fruit in a sentence.');
  const parts = await page.evaluate(() => window.parts);
  assert.ok(parts.length > 1 && parts.at(-1).toLowerCase().includes('mango'));
  const cache = fs.readFileSync(path.join(folder, 'byte-context.bin'));
  assert.ok(!cache.includes('mango'));
  console.log('Local streamed chunks', parts.length);
} finally {
  await ctx.app.close();
}
ctx = await launch();
try {
  const { page, ask, call } = ctx;
  await page.getByRole('button', { name: 'Byte', exact: true }).click();
  await ask('What is my favorite fruit?');
  const reply = await page.locator('.byte-exchange div p').last().innerText();
  assert.match(reply, /mango/i);
  await ask('What do you remember about me?');
  assert.match(await page.locator('.byte-exchange div p').last().innerText(), /brief replies/);
  await call('assistant.clear');
  assert.ok(!fs.existsSync(path.join(folder, 'byte-context.bin')));
  console.log('Restart recall and clear passed');
  if (process.argv.includes('--vision')) {
    await ctx.app.evaluate(({ desktopCapturer, dialog, nativeImage, screen }, image) => {
      const thumbnail = nativeImage.createFromPath(image).resize({ width: 640 });
      if (thumbnail.isEmpty()) throw Error('Missing sample image');
      const fakeSources = async () => {
        globalThis.sampleRequests++;
        return screen.getAllDisplays().map((d) => ({ display_id: String(d.id), thumbnail }));
      };
      globalThis.sampleRequests = 0;
      desktopCapturer.getSources = fakeSources;
      dialog.showMessageBox = async (options) => ({
        response:
          desktopCapturer.getSources === fakeSources &&
          options.message === 'Describe the screen under your pointer?' &&
          globalThis.allowSample
            ? 1
            : 0,
      });
    }, path.resolve('apps/website/desktop.png'));
    await ask('Describe my screen');
    assert.equal(await ctx.app.evaluate(() => globalThis.sampleRequests), 0);
    await ctx.app.evaluate(() => {
      globalThis.allowSample = true;
    });
    await ask('Describe my screen');
    assert.equal(await ctx.app.evaluate(() => globalThis.sampleRequests), 1);
    console.log('Sample description', await page.locator('.byte-exchange div p').last().innerText());
    await ask('About that, what kind of application was visible?');
    console.log('Follow-up', await page.locator('.byte-exchange div p').last().innerText());
    assert.ok(!fs.existsSync(path.join(folder, 'byte-context.bin')));
  }
} finally {
  await ctx.app.close();
}
