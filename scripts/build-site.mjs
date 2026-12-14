import { build } from 'esbuild';
import { copyFile, mkdir, writeFile, readFile } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { createHash } from 'node:crypto';
const out = 'release/website';
const { version } = JSON.parse(await readFile('package.json', 'utf8'));
const filename = 'GupShup-Likho-Setup-' + version + '.exe';
const exe = 'release/' + version + '/' + filename;
const html = await readFile('apps/website/index.html', 'utf8');
if (!html.includes(filename)) throw Error('Refresh version and download links in apps/website/index.html');
await mkdir(out, { recursive: true });
const files = {
  'index.html': 'apps/website/index.html',
  'site.css': 'apps/website/site.css',
  'desktop.png': 'apps/website/desktop.png',
  'inter.woff2': 'node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2',
  'serif.woff2': 'node_modules/@fontsource/instrument-serif/files/instrument-serif-latin-400-italic.woff2',
  'inter-license.txt': 'node_modules/@fontsource-variable/inter/LICENSE',
  'serif-license.txt': 'node_modules/@fontsource/instrument-serif/LICENSE',
};
for (const asset of ['horizon.png', 'ribbon.png', 'mark.png']) files[asset] = 'apps/desktop/public/' + asset;
await Promise.all(Object.entries(files).map(([name, source]) => copyFile(source, out + '/' + name)));
await build({
  entryPoints: ['apps/website/demo.ts'],
  outfile: out + '/demo.js',
  bundle: true,
  minify: true,
  platform: 'browser',
  format: 'iife',
});
const hash = createHash('sha256');
for await (const part of createReadStream(exe)) hash.update(part);
const digest = hash.digest('hex');
await writeFile(exe + '.sha256', digest + '  ' + filename + '\n');
await copyFile(exe, out + '/' + filename);
await copyFile(exe + '.sha256', out + '/' + filename + '.sha256');
console.log('Ready at', out + '/index.html', digest);
