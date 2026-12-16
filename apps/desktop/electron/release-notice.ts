const version = /^v(0|[1-9]\d{0,3})\.(0|[1-9]\d{0,3})\.(0|[1-9]\d{0,3})$/;
function rank(tag: string) {
  const match = version.exec(tag);
  return match ? Number(match[1]) * 1e8 + Number(match[2]) * 1e4 + Number(match[3]) : -1;
}
export function releaseNotice(current: string, input: unknown) {
  let highest = rank('v' + current);
  if (!Array.isArray(input) || highest < 0) throw Error('Invalid release data');
  let result: { tag: string; notes: string; url: string } | undefined;
  for (const r of input) {
    const tag = r?.tag_name;
    if (typeof tag !== 'string' || r.draft !== false || rank(tag) <= highest || !Array.isArray(r.assets))
      continue;
    const file = 'BolKe-Type-Setup-' + tag.slice(1) + '.exe';
    if (
      !r.assets.some(
        (a: { name: string; digest: string }) => a?.name === file && /^sha256:[a-f0-9]{64}$/.test(a.digest),
      )
    )
      continue;
    highest = rank(tag);
    const notes = String(r.body || '')
      .replace(/https?:\/\/\S+/g, '')
      .replace(/[\p{C}#*_]+/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 155);
    result = {
      tag,
      notes: (r.prerelease ? 'Preview · ' : '') + (notes || 'Open GitHub for release notes.'),
      url: 'https://github.com/Shahji-01/BolkeType/releases/tag/' + tag,
    };
  }
  return result;
}
