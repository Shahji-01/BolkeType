import { publicSupport } from './public-support.mjs';
import { writePages } from './site-pages.mjs';
import { libraryFiles } from './website-library.mjs';
import { stat } from 'node:fs/promises';
import { build } from 'esbuild';
import { copyFile, writeFile, readFile } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { createHash } from 'node:crypto';
import { stageDirectory } from './stage-directory.mjs';
const hosted = process.env.BOLKE_VERCEL_BUILD === '1';
const support = publicSupport(hosted ? { SITE_SUPPORT_EMAIL: process.env.SITE_SUPPORT_EMAIL } : process.env);
const sponsors = JSON.parse(await readFile('apps/website/sponsors.json', 'utf8'));
if (
  !Array.isArray(sponsors) ||
  sponsors.some((entry) => {
    const name = typeof entry === 'string' ? entry : entry?.name;
    if (
      typeof entry !== 'string' &&
      (!entry ||
        Object.keys(entry).some((k) => !['name', 'since'].includes(k)) ||
        !Number.isInteger(entry.since) ||
        entry.since < 2026 ||
        entry.since > new Date().getFullYear())
    )
      return true;
    return (
      typeof name !== 'string' ||
      !name.trim() ||
      name.length > 48 ||
      !/^[\p{L}\p{M}\p{N} .'’&_-]+$/u.test(name)
    );
  })
) {
  throw Error('sponsors.json must contain only approved public display names, up to 48 characters.');
}
const { version } = JSON.parse(await readFile('package.json', 'utf8'));
const filename = 'BolKe-Type-Setup-' + version + '.exe';
const candidate = process.env.SITE_LOCAL_CANDIDATE || '';
if (candidate && !/^rc\d+$/.test(candidate)) throw Error('Expected a local rc folder number.');
const exe = 'release/' + version + '/' + (candidate ? candidate + '/' : '') + filename;
const html = await readFile('apps/website/index.html', 'utf8');
if (!html.includes(filename)) throw Error('Refresh version and download links in apps/website/index.html');
await stageDirectory(hosted ? 'vercel' : 'website', async (out) => {
  const files = {
    'frame.css': 'apps/website/frame.css',
    'navigation.js': 'apps/website/navigation.js',
    'library.css': 'apps/website/library.css',
    'library.js': 'apps/website/library.js',
    'pocket.html': 'apps/website/pocket.html',

    'site.css': 'apps/website/site.css',
    'support.css': 'packages/shared/support.css',
    'desktop.png': 'apps/website/desktop.png',
    'inter.woff2': 'node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2',
    'serif.woff2': 'node_modules/@fontsource/instrument-serif/files/instrument-serif-latin-400-italic.woff2',
    'inter-license.txt': 'node_modules/@fontsource-variable/inter/LICENSE',
    'serif-license.txt': 'node_modules/@fontsource/instrument-serif/LICENSE',
  };
  for (const asset of [
    'horizon.webp',
    'ribbon.webp',
    'mark.webp',
    'byte.webp',
    'switch.webp',
    'dot.webp',
    'social.jpg',
    'next-monday.mp4',
  ])
    files[asset] = 'apps/website/media/' + asset;
  await Promise.all(Object.entries(files).map(([name, source]) => copyFile(source, out + '/' + name)));
  await build({
    entryPoints: ['apps/website/demo.ts', 'apps/website/support.ts'],
    jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"production"', SITE_SUPPORT: JSON.stringify(support) },
    outdir: out,
    bundle: true,
    minify: true,
    platform: 'browser',
    format: 'iife',
  });
  await build({
    entryPoints: ['apps/website/pocket.ts'],
    outfile: out + '/pocket.js',
    bundle: true,
    minify: true,
    platform: 'browser',
  });
  const vsix = 'Byte-Developer-' + version + '.vsix';
  await copyFile('release/' + (hosted ? 'vercel-extension' : version) + '/' + vsix, out + '/' + vsix);
  if (hosted) {
    const { publishedInstaller } = await import('./published-installer.mjs');
    const release = await publishedInstaller(version);
    await writePages(out, html, version, filename, release?.digest, release?.bytes, release?.url);
    console.log(release ? 'Direct installer available' : 'Awaiting public Windows release');
    return;
  }
  const hash = createHash('sha256');
  for await (const part of createReadStream(exe)) hash.update(part);
  const digest = hash.digest('hex');
  await writePages(out, html, version, filename, digest, (await stat(exe)).size);
  await writeFile(exe + '.sha256', digest + '  ' + filename + '\n');
  await copyFile(exe, out + '/' + filename);
  await copyFile(exe + '.sha256', out + '/' + filename + '.sha256');
  await writeFile(
    out + '/publish.json',
    JSON.stringify([
      ...Object.keys(files),
      ...libraryFiles,
      'index.html',
      'privacy.html',
      'terms.html',
      'robots.txt',
      'sitemap.xml',
      'demo.js',
      'support.js',
      'pocket.js',
      vsix,
    ]),
  );
  await writeFile(
    out + '/build.json',
    JSON.stringify({
      version,
      digest,
      preview: Boolean(candidate || support.checkoutMode),
      payments: Boolean(support.upi || support.paymentPage || process.env.SITE_RAZORPAY_PAGE),
    }),
  );
});
console.log(hosted ? 'Ready at release/vercel/index.html' : 'Ready at release/website/index.html');
