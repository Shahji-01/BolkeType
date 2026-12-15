import path from 'node:path';
import { spawnSync } from 'node:child_process';
const cpu = process.argv.indexOf('--cpu');
if (cpu !== -1) process.argv.splice(cpu, 1);
const exe = path.resolve('release/0.15.0', cpu !== -1 ? 'cpu' : '', 'win-unpacked/BolKe Type.exe');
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
