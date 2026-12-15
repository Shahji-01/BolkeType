import { readFile, writeFile, copyFile } from 'node:fs/promises';
import { stageDirectory } from './stage-directory.mjs';
const { version } = JSON.parse(await readFile('package.json', 'utf8'));
const installer = 'BolKe-Type-Setup-' + version + '.exe';
const url = 'https://github.com/Shahji-01/GupShup-Liko/releases/download/v' + version + '/';
const info = JSON.parse(await readFile('release/website/build.json', 'utf8'));
if (info.version !== version || info.preview !== false || process.env.BOLKE_LOCAL_CHECKOUT)
  throw Error('Rebuild the current website without local preview or checkout settings.');
if (info.payments && process.env.SITE_PAYMENTS_CONFIRMED !== 'true')
  throw Error('Confirm the live payment destination before staging contributions.');
await stageDirectory('pages', async (out) => {
  const files = JSON.parse(await readFile('release/website/publish.json', 'utf8'));
  for (const file of files) {
    if (!/^[a-zA-Z0-9._-]+$/.test(file) || file.startsWith('.')) throw Error('Invalid website asset');
    await copyFile('release/website/' + file, out + '/' + file);
  }
  const home = await readFile('release/website/index.html', 'utf8');
  const base = new URL(home.match(/rel="canonical" href="([^"]+)"/)[1]).pathname;
  for (const file of files.filter((name) => name.endsWith('.html'))) {
    const html = (await readFile('release/website/' + file, 'utf8'))
      .replace('<base href="./">', '<base href="' + base + '">')
      .replaceAll('href="' + installer, 'href="' + url + installer)
      .replaceAll(
        'Unsigned preview',
        process.env.SITE_SIGNED === 'true' ? 'Signed release' : 'Unsigned preview',
      );
    await writeFile(out + '/' + file, html);
  }
});
