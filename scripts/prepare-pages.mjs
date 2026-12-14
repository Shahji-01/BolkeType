import { readFile, writeFile, cp, mkdir } from 'node:fs/promises';
const { version } = JSON.parse(await readFile('package.json', 'utf8'));
const installer = 'GupShup-Likho-Setup-' + version + '.exe';
const url = 'https://github.com/Shahji-01/GupShup-Liko/releases/download/v' + version + '/';
await mkdir('release/pages', { recursive: true });
await cp('release/website', 'release/pages', {
  recursive: true,
  filter: (p) => !p.endsWith('.exe') && !p.endsWith('.sha256'),
});
const html = (await readFile('release/website/index.html', 'utf8'))
  .replaceAll('href="' + installer, 'href="' + url + installer)
  .replaceAll('Unsigned preview', 'Signed release');
await writeFile('release/pages/index.html', html);
