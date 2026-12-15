export async function publishedInstaller(version, request = fetch) {
  const name = 'BolKe-Type-Setup-' + version + '.exe';
  const url = 'https://github.com/Shahji-01/GupShup-Liko/releases/download/v' + version + '/' + name;
  const checksum = await request(url + '.sha256', { signal: AbortSignal.timeout(20000) });
  if (checksum.status === 404) return null;
  if (!checksum.ok) throw Error('Release checksum unavailable: ' + checksum.status);
  const [digest, file] = (await checksum.text()).trim().split(/\s+/);
  if (!/^[a-f0-9]{64}$/.test(digest) || file !== name) throw Error('Invalid release checksum');
  const installer = await request(url, { method: 'HEAD', signal: AbortSignal.timeout(20000) });
  const bytes = Number(installer.headers.get('content-length'));
  if (!installer.ok || !Number.isSafeInteger(bytes) || bytes <= 0) throw Error('Invalid release download');
  return { digest, bytes, url };
}
