import { readFile, writeFile, copyFile, mkdir } from 'node:fs/promises';
const { version } = JSON.parse(await readFile('package.json', 'utf8'));
const installer = 'BolKe-Type-Setup-' + version + '.exe';
const url = 'https://github.com/Shahji-01/GupShup-Liko/releases/download/v' + version + '/';
await mkdir('release/pages', { recursive: true });
const files = JSON.parse(await readFile('release/website/publish.json', 'utf8'));
for (const file of files) {
  if (!/^[a-zA-Z0-9._-]+$/.test(file) || file.startsWith('.')) throw Error('Invalid website asset');
  await copyFile('release/website/' + file, 'release/pages/' + file);
}
const home = await readFile('release/website/index.html', 'utf8');
const base = new URL(home.match(/rel="canonical" href="([^"]+)"/)[1]).pathname;
for (const file of ['index.html', 'download.html', '404.html']) {
  const html = (await readFile('release/website/' + file, 'utf8'))
    .replace('<base href="./">', '<base href="' + base + '">')
    .replaceAll('href="' + installer, 'href="' + url + installer)
    .replaceAll(
      'Unsigned preview',
      process.env.SITE_SIGNED === 'true' ? 'Signed release' : 'Unsigned preview',
    );
  await writeFile('release/pages/' + file, html);
}
