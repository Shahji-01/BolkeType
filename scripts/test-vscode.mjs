import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
const commands = new Map(),
  exports = {},
  errors = [];
let prompt,
  include = false,
  cancel = false;
let approve = false,
  runs = 0,
  saved,
  opened;
const vscode = {
  ProgressLocation: { Notification: 1 },
  languages: {
    getDiagnostics: () => [
      { range: { intersection: () => true, start: { line: 4 } }, message: 'Missing property' },
    ],
  },
  commands: {
    registerCommand: (name, fn) => commands.set(name, fn),
    executeCommand: async () => [{ name: 'useAccount', children: [{ name: 'user_id' }] }],
  },
  window: {
    activeTextEditor: {
      selection: { isEmpty: false },
      document: { uri: 'fixture.ts', getText: () => 'const x = 1' },
    },
    withProgress: async (_, fn) => fn({}, { isCancellationRequested: cancel }),
    showTextDocument: async (d) => {
      prompt = d.content;
    },
    showQuickPick: async (values, { canPickMany }) => (canPickMany ? values : values[0]),
    showSaveDialog: async () => true,
    showInputBox: async () => '5173',
    showWarningMessage: async () => (approve ? 'Run task' : undefined),
    showInformationMessage: async (message) =>
      message.startsWith('Include') ? (include ? 'Include' : 'Skip') : true,
    showErrorMessage: (e) => errors.push(e),
  },
  workspace: {
    isTrusted: false,
    workspaceFolders: [{}],
    asRelativePath: (v) => v,
    openTextDocument: async (d) => d,
    fs: {
      writeFile: async (_, buf) => {
        saved = JSON.parse(buf.toString());
      },
    },
  },
  tasks: {
    fetchTasks: async () => [{ name: 'demo', source: 'test' }],
    executeTask: async (task) => {
      runs++;
      return { task };
    },
  },
  env: {
    openExternal: async (url) => {
      opened = url;
    },
  },
  Uri: { parse: (url) => url },
};
runInNewContext(await readFile('apps/vscode/extension.cjs', 'utf8'), {
  exports,
  Buffer,
  require: (name) => {
    if (name === 'node:net')
      return {
        createConnection: ({ host, port }) => {
          assert.equal(host, '127.0.0.1');
          assert.equal(port, 5173);
          return {
            destroy() {},
            once(event, cb) {
              if (event === 'connect') void Promise.resolve().then(cb);
              return this;
            },
            setTimeout() {},
          };
        },
      };
    assert.equal(name, 'vscode');
    return vscode;
  },
});
exports.activate({ subscriptions: [] });
const launch = commands.get('byte.workspace');
await launch();
assert.equal(runs, 0);
assert.match(errors.pop(), /trusted/);
vscode.workspace.isTrusted = true;
await launch();
assert.equal(runs, 0);
approve = true;
await launch();
assert.equal(runs, 1);
assert.equal(opened, 'http://localhost:5173/');
cancel = true;
opened = undefined;
await launch();
assert.equal(opened, undefined);
await commands.get('byte.prompt')();
assert.doesNotMatch(prompt, /Missing property/);
include = true;
await commands.get('byte.prompt')();
assert.match(prompt, /Line 5 · Missing property/);
await commands.get('byte.symbols')();
assert.deepEqual(saved, [
  { cue: 'use Account', text: 'useAccount' },
  { cue: 'user id', text: 'user_id' },
]);
assert.deepEqual(errors, []);
console.log('VS Code mock host passed trust, cancellation, approval, localhost and symbol export checks');
