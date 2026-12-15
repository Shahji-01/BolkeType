const enc = new TextEncoder();
async function key(pass: string, salt: Uint8Array<ArrayBuffer>) {
  if (pass.length < 12) throw Error('Use a passphrase of at least 12 characters.');
  const base = await crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 600000, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}
export async function encryptNote(pass: string, text: string) {
  if (!text.trim() || text.length > 200000) throw Error('Choose a note of up to 200,000 characters.');
  const salt = crypto.getRandomValues(new Uint8Array(16)),
    iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await key(pass, salt), enc.encode(text));
  return new Blob(['GL01', salt, iv, data], { type: 'application/octet-stream' });
}
export async function decryptNote(pass: string, file: Blob) {
  if (file.size < 49 || file.size > 900000) throw Error('Invalid note size.');
  const buf = await file.arrayBuffer();
  if (new TextDecoder().decode(buf.slice(0, 4)) !== 'GL01') throw Error('Choose a Byte note.');
  const k = await key(pass, new Uint8Array(buf.slice(4, 20)));
  try {
    return new TextDecoder().decode(
      await crypto.subtle.decrypt({ name: 'AES-GCM', iv: buf.slice(20, 32) }, k, buf.slice(32)),
    );
  } catch {
    throw Error('Incorrect passphrase or damaged note.');
  }
}
export function downloadNote(file: Blob) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = 'Byte-' + Date.now() + '.byte';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
export async function encryptVoice(pass: string, wav: ArrayBuffer) {
  if (wav.byteLength < 8044 || wav.byteLength > 1440044)
    throw Error('Record between a quarter second and 45 seconds.');
  const salt = crypto.getRandomValues(new Uint8Array(16)),
    iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: enc.encode('GL02') },
    await key(pass, salt),
    wav,
  );
  return new Blob(['GL02', salt, iv, data], { type: 'application/octet-stream' });
}
export async function decryptVoice(pass: string, file: Blob) {
  if (file.size < 8092 || file.size > 1440092) throw Error('Invalid voice file size.');
  const buf = await file.arrayBuffer();
  if (new TextDecoder().decode(buf.slice(0, 4)) !== 'GL02') throw Error('Select an encrypted voice clip.');
  const k = await key(pass, new Uint8Array(buf.slice(4, 20)));
  try {
    return await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: buf.slice(20, 32), additionalData: enc.encode('GL02') },
      k,
      buf.slice(32),
    );
  } catch {
    throw Error('Incorrect passphrase or damaged audio.');
  }
}
