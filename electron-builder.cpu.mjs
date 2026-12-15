import { readFileSync } from 'node:fs';
import { load } from 'js-yaml';
const config = load(readFileSync(new URL('./electron-builder.yml', import.meta.url), 'utf8'));
// Keep the same application identity and settings when switching editions.
config.directories.output += '/cpu';
config.win.artifactName = 'BolKe-Type-CPU-Setup-${version}.${ext}';
config.extraResources[0].filter = ['**/*', '!**/nvidia/cublas/**'];
export default config;
