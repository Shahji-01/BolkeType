import path from 'node:path';
import { spawnSync } from 'node:child_process';
const exe = path.resolve('release/0.5.1/win-unpacked/GupShup Likho.exe');
if (process.argv.includes('--download-model')) {
  process.env.GUPSHUP_MODEL_TEST = '1';
  process.argv.splice(process.argv.indexOf('--download-model'), 1);
}
if (process.argv.includes('--windows-apps')) {
  process.env.GUPSHUP_WINDOWS_TESTS = '1';
  process.argv.splice(process.argv.indexOf('--windows-apps'), 1);
}
const test = spawnSync(
  process.execPath,
  ['node_modules/@playwright/test/cli.js', 'test', ...process.argv.slice(2)],
  {
    env: { ...process.env, GUPSHUP_PACKAGED_EXE: exe },
    stdio: 'inherit',
    windowsHide: true,
  },
);
process.exitCode = test.status ?? 1;
