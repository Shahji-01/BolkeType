import { it, expect } from 'vitest';
import { releaseNotice } from '../../electron/release-notice';
const release = {
  tag_name: 'v0.16.0',
  draft: false,
  body: '## Faster typing',
  html_url: 'https://example.org',
  assets: [{ name: 'BolKe-Type-Setup-0.16.0.exe', digest: 'sha256:' + '1'.repeat(64) }],
};
it('pins release notes to the project and never uses supplied links', () => {
  expect(releaseNotice('0.9.0', [release])).toEqual({
    tag: 'v0.16.0',
    notes: 'Faster typing',
    url: 'https://github.com/Shahji-01/BolkeType/releases/tag/v0.16.0',
  });
});
it('ignores stale, draft, malformed and missing digest releases', () => {
  expect(releaseNotice('0.16.0', [release])).toBeUndefined();
  expect(
    releaseNotice('0.15.0', [
      { ...release, draft: true },
      { ...release, tag_name: 'v99.0.0/..' },
      { ...release, assets: [{ name: release.assets[0].name }] },
    ]),
  ).toBeUndefined();
});
