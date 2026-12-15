import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { readFile, readdir, stat } from 'node:fs/promises';
import { load } from 'js-yaml';

const read = (file) => readFile(file, 'utf8');
const json = async (file) => JSON.parse(await read(file));
const { version } = await json('package.json');
const lock = await json('package-lock.json');
const builder = load(await read('electron-builder.yml'));
const dir = 'release/' + version;
const exe = 'BolKe-Type-Setup-' + version + '.exe';
const extension = 'Byte-Developer-' + version + '.vsix';
const site = 'release/website/';
const pages = 'release/pages/';
const info = await json(site + 'build.json');
for (const value of [
  lock.version,
  lock.packages[''].version,
  (await json('apps/vscode/package.json')).version,
  info.version,
])
  assert.equal(value, version, 'Package versions differ');
assert.equal(builder.directories.output, dir);
assert.equal(info.preview, false, 'Local checkout or candidate selected');
if (info.payments) assert.equal(process.env.SITE_PAYMENTS_CONFIRMED, 'true');
const manifest = await json(site + 'publish.json');
assert.deepEqual((await readdir(pages)).sort(), [...manifest].sort(), 'Unexpected Pages files');
assert.deepEqual(
  (await readdir(site)).sort(),
  [...manifest, 'publish.json', 'build.json', exe, exe + '.sha256'].sort(),
);
for (const file of manifest) {
  if (file !== extension)
    assert.match(file, /^[\w-]+\.(?:css|js|html|txt|xml|jpg|png|webp|woff2|mp4|svg|ico)$/);
  assert.ok((await stat(pages + file)).size > 0, file);
}
assert.deepEqual(await readFile(pages + extension), await readFile(dir + '/' + extension));
const update = load(await read(dir + '/latest.yml'));
assert.equal(update.version, version);
assert.equal(update.path, exe);
const sha256 = createHash('sha256');
const sha512 = createHash('sha512');
for await (const part of createReadStream(dir + '/' + exe)) {
  sha256.update(part);
  sha512.update(part);
}
const digest = sha256.digest('hex');
assert.equal(info.digest, digest);
assert.equal(update.sha512, sha512.digest('base64'));
assert.deepEqual(update.files, [
  { url: exe, sha512: update.sha512, size: (await stat(dir + '/' + exe)).size },
]);
assert.ok((await stat(dir + '/' + exe + '.blockmap')).size > 0);
const copy = createHash('sha256');
for await (const part of createReadStream(site + exe)) copy.update(part);
assert.equal(copy.digest('hex'), digest, 'Website installer differs');
for (const root of [site, dir + '/'])
  assert.equal(await read(root + exe + '.sha256'), digest + '  ' + exe + '\n');
const url =
  'https://github.com/' +
  builder.publish.owner +
  '/' +
  builder.publish.repo +
  '/releases/download/v' +
  version +
  '/' +
  exe;
for (const page of ['index.html', 'download.html']) {
  const html = await read(pages + page);
  assert.ok(html.includes('href="' + url + '"'), page);
  assert.ok(html.includes('href="' + url + '.sha256"'), page);
  assert.ok(html.includes(process.env.SITE_SIGNED === 'true' ? 'Signed release' : 'Unsigned preview'), page);
}
console.log('Verified', version, digest, manifest.length, 'public files');
