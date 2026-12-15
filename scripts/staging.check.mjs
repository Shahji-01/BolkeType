import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import test from 'node:test';
import { publishedInstaller } from './published-installer.mjs';
const { Response } = globalThis;

test('Vercel enables download only for a matching public installer and checksum', async () => {
  const version = '1.0.0';
  const name = 'BolKe-Type-Setup-1.0.0.exe';
  const digest = 'a'.repeat(64);
  const missing = () => new Response(null, { status: 404 });
  assert.equal(await publishedInstaller(version, missing), null);
  await assert.rejects(publishedInstaller(version, () => new Response(digest + '  other.exe')));
  const checksum = () => new Response(digest + '  ' + name + '\n');
  await assert.rejects(
    publishedInstaller(version, (_, options) => (options.method ? missing() : checksum())),
  );
  const result = await publishedInstaller(version, (url, options) => {
    if (url.endsWith('.sha256')) return checksum();
    assert.equal(options.method, 'HEAD');
    return new Response(null, { headers: { 'content-length': '1024' } });
  });
  assert.equal(result.digest, digest);
  assert.equal(result.bytes, 1024);
  assert.ok(result.url.endsWith('/v1.0.0/' + name));
});

test('Pages rejects previews, keeps the last good build and replaces obsolete files', async () => {
  await mkdir('.local', { recursive: true });
  const cwd = await mkdtemp(resolve('.local/pages-test-'));
  const site = join(cwd, 'release/website');
  const pages = join(cwd, 'release/pages');
  await mkdir(site, { recursive: true });
  await mkdir(pages);
  const previous = join(pages, 'old.vsix');
  await writeFile(previous, 'previous');
  await writeFile(join(cwd, 'package.json'), '{"version":"1.0.0"}');
  const env = { ...process.env, BOLKE_LOCAL_CHECKOUT: '', SITE_PAYMENTS_CONFIRMED: '', SITE_SIGNED: '' };
  const run = () =>
    spawnSync(process.execPath, [resolve('scripts/prepare-pages.mjs')], {
      cwd,
      env,
      encoding: 'utf8',
      windowsHide: true,
    });
  const setBuild = (options) =>
    writeFile(join(site, 'build.json'), JSON.stringify({ version: '1.0.0', preview: false, ...options }));
  await setBuild({ preview: true });
  assert.match(run().stderr, /without local preview/);
  await setBuild({ payments: true });
  assert.match(run().stderr, /live payment destination/);
  await setBuild({});
  const files = ['index.html', 'download.html', '404.html'];
  await writeFile(join(site, 'publish.json'), JSON.stringify(files));
  assert.notEqual(run().status, 0);
  assert.equal(await readFile(previous, 'utf8'), 'previous');
  for (const file of files)
    await writeFile(
      join(site, file),
      '<link rel="canonical" href="https://example.org/app/"><a href="BolKe-Type-Setup-1.0.0.exe">Unsigned preview</a>',
    );
  const result = run();
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual((await readdir(pages)).sort(), files.sort());
  const home = await readFile(join(pages, 'index.html'), 'utf8');
  assert.match(home, /releases\/download\/v1\.0\.0\/BolKe-Type-Setup-1\.0\.0\.exe/);
  assert.match(home, /Unsigned preview/);
});
