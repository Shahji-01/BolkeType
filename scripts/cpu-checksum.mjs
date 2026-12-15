import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import config from '../electron-builder.cpu.mjs';

const { version } = JSON.parse(await readFile('package.json', 'utf8'));
const name = config.win.artifactName.replace('${version}', version).replace('${ext}', 'exe');
const file = config.directories.output + '/' + name;
const hash = createHash('sha256');
for await (const chunk of createReadStream(file)) hash.update(chunk);
await writeFile(file + '.sha256', hash.digest('hex') + '  ' + name + '\n');
