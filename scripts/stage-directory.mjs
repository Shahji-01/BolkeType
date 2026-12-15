import { mkdir, mkdtemp, rename } from 'node:fs/promises';

// Never mix a previous build's files into a downloadable site or Pages artifact.
export async function stageDirectory(name, build) {
  if (!['website', 'pages', 'vercel', 'cloudflare'].includes(name)) throw Error('Unknown release directory');
  await mkdir('release', { recursive: true });
  const target = 'release/' + name;
  const staging = await mkdtemp(target + '-stage-');
  await build(staging);
  await mkdir('.local', { recursive: true });
  const previous = '.local/' + name + '-previous-' + Date.now();
  let moved = false;
  try {
    await rename(target, previous);
    moved = true;
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  try {
    await rename(staging, target);
  } catch (error) {
    if (moved) await rename(previous, target);
    throw error;
  }
}
