/* global require, exports, Buffer, setTimeout */
// VS Code provides this module through its CommonJS extension host.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const vscode = require('vscode');
const { window, workspace } = vscode;
exports.activate = (context) => {
  function register(name, fn) {
    context.subscriptions.push(
      vscode.commands.registerCommand('byte.' + name, async () => {
        try {
          await fn();
        } catch (e) {
          window.showErrorMessage(e.message);
        }
      }),
    );
  }
  register('workspace', async () => {
    if (!workspace.isTrusted || !workspace.workspaceFolders?.length)
      throw Error('Open a trusted workspace first.');
    const tasks = await vscode.tasks.fetchTasks();
    const choice = await window.showQuickPick(
      tasks.map((task) => ({
        label: task.name,
        description: task.source + ' · ' + (task.scope?.name ?? 'Workspace'),
        task,
      })),
      { placeHolder: 'Choose a configured VS Code task you trust' },
    );
    if (!choice) return;
    const port = await window.showInputBox({
      prompt: 'Local preview port, or leave blank to run only the task',
      validateInput: (text) =>
        !text || (/^\d{1,5}$/.test(text) && Number(text) > 0 && Number(text) < 65536)
          ? undefined
          : 'Enter a port from 1 to 65535',
    });
    if (port === undefined || !workspace.isTrusted) return;
    if (
      (await window.showWarningMessage(
        'Run ' + choice.label + ' (' + choice.description + ')?',
        {
          modal: true,
          detail:
            'This executes a workspace task with your Windows account. Only proceed if you trust its definition and dependencies.',
        },
        'Run task',
      )) !== 'Run task'
    )
      return;
    if (!workspace.isTrusted) return;
    const run = await vscode.tasks.executeTask(choice.task);
    if (port) {
      const listening = await window.withProgress(
        {
          location: vscode.ProgressLocation.Notification,
          title: 'Waiting for localhost:' + port,
          cancellable: true,
        },
        async (_, token) => {
          for (let i = 0; i < 30 && !token.isCancellationRequested && workspace.isTrusted; i++) {
            const ready = await new Promise((resolve) => {
              // eslint-disable-next-line @typescript-eslint/no-require-imports
              const socket = require('node:net').createConnection({ host: '127.0.0.1', port: Number(port) });
              const done = (value) => {
                socket.destroy();
                resolve(value);
              };
              socket
                .once('connect', () => done(true))
                .once('error', () => done(false))
                .setTimeout(450, () => done(false));
            });
            if (ready) return true;
            await new Promise((resolve) => setTimeout(resolve, 500));
          }
          return false;
        },
      );
      if (!workspace.isTrusted) return;
      if (!listening) {
        window.showInformationMessage(
          'Stopped waiting for ' + run.task.name + '. Check the terminal for readiness.',
        );
        return;
      }
      const open = await window.showInformationMessage('Local port is listening.', 'Open localhost:' + port);
      if (open && workspace.isTrusted)
        await vscode.env.openExternal(vscode.Uri.parse('http://localhost:' + port + '/'));
    }
  });
  register('symbols', async () => {
    const editor = window.activeTextEditor;
    if (!editor) return;
    const symbols = await vscode.commands.executeCommand(
      'vscode.executeDocumentSymbolProvider',
      editor.document.uri,
    );
    const names = new Set();
    function visit(items) {
      for (const s of items ?? []) {
        if (/^[\p{L}_][\p{L}\p{M}\d_]{1,70}$/u.test(s.name)) names.add(s.name);
        visit(s.children);
      }
    }
    visit(symbols);
    if (!names.size) throw Error('No symbols available in the active file.');
    const selected = await window.showQuickPick([...names], {
      canPickMany: true,
      placeHolder: 'Choose identifiers to include in your speech hints and snippets.',
    });
    if (!selected?.length) return;
    if (selected.length > 100) throw Error('Choose up to 100 identifiers.');
    const dest = await window.showSaveDialog({ filters: { 'Snippet pack': ['json'] } });
    if (!dest) return;
    const pack = selected.map((text) => ({
      text,
      cue:
        text
          .replace(/([a-z])([A-Z])/g, '$1 $2')
          .replace(/_/g, ' ')
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 99) || text,
    }));
    await workspace.fs.writeFile(dest, Buffer.from(JSON.stringify(pack, null, 2)));
  });
  register('files', async () => {
    const files = await workspace.findFiles(
      '**/*.{ts,tsx,js,jsx,py,css,html,go,rs,java,cpp,md}',
      '**/{node_modules,.git,dist,build,.venv,target}/**',
      1000,
    );
    const chosen = await window.showQuickPick(
      files.map((uri) => ({ label: workspace.asRelativePath(uri, true) })),
      {
        canPickMany: true,
        placeHolder: 'Choose up to 100 filenames to export. File contents stay in the editor.',
      },
    );
    if (!chosen?.length) return;
    if (chosen.length > 100) throw Error('Select at most 100 files.');
    const pack = chosen.map(({ label }, i) => ({
      cue:
        'file ' +
        (i + 1) +
        ' ' +
        label
          .split('/')
          .pop()
          .replace(/([a-z])([A-Z])/g, '$1 $2')
          .replace(/[._-]/g, ' ')
          .slice(0, 85),
      text: '@' + label,
    }));
    const dest = await window.showSaveDialog({ filters: { 'Snippet pack': ['json'] } });
    if (dest) await workspace.fs.writeFile(dest, Buffer.from(JSON.stringify(pack, null, 2)));
  });
  register('identifier', async () => {
    const editor = window.activeTextEditor;
    if (!editor || editor.selection.isEmpty) return;
    const selection = editor.selection,
      version = editor.document.version;
    const kind = await window.showQuickPick(['camelCase', 'PascalCase', 'snake_case']);
    if (!kind || editor.document.version !== version) return;
    const words = editor.document
      .getText(selection)
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .split(/[^\p{L}\p{M}\d]+/u)
      .filter(Boolean)
      .map((v) => v.toLowerCase());
    if (words.length)
      await editor.edit((edit) =>
        edit.replace(
          selection,
          kind === 'snake_case'
            ? words.join('_')
            : words
                .map((v, i) => (i || kind === 'PascalCase' ? v[0].toUpperCase() + v.slice(1) : v))
                .join(''),
        ),
      );
  });
  register('prompt', async () => {
    const editor = window.activeTextEditor;
    if (!editor || editor.selection.isEmpty) return;
    const text = editor.document.getText(editor.selection);
    const goal = await window.showInputBox({ prompt: 'Describe your intended change' });
    if (!goal) return;
    const diagnostics = vscode.languages
      .getDiagnostics(editor.document.uri)
      .filter((d) => d.range.intersection(editor.selection))
      .slice(0, 12);
    const include =
      diagnostics.length &&
      (await window.showInformationMessage(
        'Include diagnostics from this selection in the local prompt?',
        'Include',
        'Skip',
      )) === 'Include';
    const content = [
      'Task',
      goal,
      '',
      'Reference from ' + workspace.asRelativePath(editor.document.uri, true),
      text,
      '',
      ...(include
        ? [
            'Editor diagnostics',
            ...diagnostics.map((d) => 'Line ' + (d.range.start.line + 1) + ' · ' + d.message.slice(0, 500)),
          ]
        : []),
      'Describe the change, preserve unrelated behavior and include tests.',
    ].join('\n');
    await window.showTextDocument(await workspace.openTextDocument({ language: 'markdown', content }));
  });
};
