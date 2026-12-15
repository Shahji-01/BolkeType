import QR from 'qrcode';
import jsQR from 'jsqr';
async function encode(s: string) {
  const data = await new Response(
    new Blob([s]).stream().pipeThrough(new CompressionStream('gzip')),
  ).arrayBuffer();
  return 'BP1.' + btoa(String.fromCharCode(...new Uint8Array(data)));
}
async function decode(code: string) {
  if (!code.startsWith('BP1.') || code.length > 3600) throw Error('Invalid pairing code');
  const stream = new Blob([Uint8Array.from(atob(code.slice(4)), (c) => c.charCodeAt(0))])
    .stream()
    .pipeThrough(new DecompressionStream('gzip'))
    .getReader();
  let s = '';
  for (;;) {
    const { done, value } = await stream.read();
    if (done) break;
    s += new TextDecoder().decode(value);
    if (s.length > 16000) {
      await stream.cancel();
      throw Error('Invalid code size');
    }
  }
  if (
    !s.startsWith('v=0') ||
    s.match(/^m=/gm)?.length !== 1 ||
    !/^m=application .*UDP\/DTLS\/SCTP webrtc-datachannel/m.test(s) ||
    !/^a=fingerprint:sha-256 /im.test(s) ||
    /^a=(?:remote-candidates|ice-lite)/im.test(s)
  )
    throw Error('Expected a Pocket data connection');
  return s;
}
async function scan(f: File) {
  if (f.size > 16000000) throw Error('Choose a smaller QR image');
  const img = await createImageBitmap(f);
  const c = document.createElement('canvas'),
    scale = Math.min(1, 1900 / Math.max(img.width, img.height));
  c.width = img.width * scale;
  c.height = img.height * scale;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(img, 0, 0, c.width, c.height);
  img.close();
  const result = jsQR(ctx.getImageData(0, 0, c.width, c.height).data, c.width, c.height);
  if (!result) throw Error('Crop around the QR code or paste the pairing text.');
  return result.data;
}
export function pair(
  root: HTMLElement,
  read: () => string,
  receive: (data: string | ArrayBuffer) => void,
  voice?: () => ArrayBuffer | undefined,
) {
  const host = !voice;
  let pc: RTCPeerConnection | undefined,
    channel: RTCDataChannel | undefined,
    timer: ReturnType<typeof setTimeout>,
    verified = false,
    other = false;
  const create = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '') => {
    const el = document.createElement(tag);
    el.textContent = text;
    root.append(el);
    return el;
  };
  const button = (text: string, fn: () => unknown) => {
    const b = create('button', text);
    b.className = 'button';
    b.type = 'button';
    b.onclick = () =>
      void Promise.resolve()
        .then(fn)
        .catch((e) => {
          status.textContent = e instanceof Error ? e.message : 'Try pairing again.';
        });
    return b;
  };
  create(
    'p',
    host
      ? 'Start here. Scan the code in Pocket, then import the reply here. Use a trusted local network.'
      : 'Scan the Studio code, then show your reply to Studio. Use a trusted local network.',
  );
  const status = create('p');
  status.setAttribute('role', 'status');
  const start = button('Create pairing code', () => init());
  const qr = create('img');
  qr.alt = 'Pairing QR code';
  qr.style.width = 'min(100%, 360px)';
  qr.style.display = 'none';
  const out = create('input');
  out.readOnly = true;
  out.setAttribute('aria-label', 'Your pairing text');
  out.onclick = () => out.select();
  const incoming = create('input');
  incoming.placeholder = host ? 'Paste Pocket reply' : 'Paste Studio code';
  const file = create('input');
  file.type = 'file';
  file.accept = 'image/*';
  file.setAttribute('aria-label', 'Scan pairing QR image');
  if (!host) file.setAttribute('capture', 'environment');
  file.onchange = async () => {
    try {
      if (file.files?.[0]) incoming.value = await scan(file.files[0]);
    } catch (e) {
      status.textContent = String(e);
    }
  };
  const connect = button('Use pairing text', async () => {
    if (!host) await init();
    const p = pc;
    if (!p || p.remoteDescription) throw Error('Disconnect and start a fresh pairing.');
    await p.setRemoteDescription({
      type: host ? 'answer' : 'offer',
      sdp: await decode(incoming.value.trim()),
    });
    if (!host) await local(p);
  });
  const accept = button('Codes match', () => {
    channel!.send('ok');
    verified = true;
    accept.disabled = true;
    ready();
  });
  const send = button('Send text', () => transfer(read()));
  const clip = button('Send voice clip', () => transfer(voice?.()));
  const stop = button('Disconnect', close);
  function close() {
    clearTimeout(timer);
    const old = pc;
    pc = undefined;
    channel?.close();
    channel = undefined;
    old?.close();
    verified = other = false;
    out.value = incoming.value = file.value = '';
    qr.removeAttribute('src');
    qr.style.display = 'none';
    start.hidden = !host;
    start.disabled = false;
    connect.disabled = host;
    accept.disabled = send.disabled = clip.disabled = stop.disabled = true;
    clip.hidden = host;
    status.textContent = 'Disconnected';
  }
  function ready() {
    if (verified && other) {
      send.disabled = clip.disabled = false;
      status.textContent = 'Connected · expires after 10 minutes';
    } else if (verified) status.textContent = 'Waiting for the other device to confirm…';
  }
  function transfer(data?: ArrayBuffer | string) {
    if (!data || (typeof data === 'string' && !data.length))
      throw Error('Prepare a note or recording first.');
    const c = channel!;
    const buf = typeof data === 'string' ? new TextEncoder().encode(data) : new Uint8Array(data);
    if (!verified || !other || !buf.length || buf.length > 1500000 || c.bufferedAmount > 0)
      throw Error('Check connection and file size, then retry.');
    c.send(typeof data === 'string' ? 'text' : 'audio');
    for (let i = 0; i < buf.length; i += 16000) c.send(buf.slice(i, i + 16000));
    c.send('end');
    status.textContent = 'Sent to paired device';
  }
  function bind(p: RTCPeerConnection, c: RTCDataChannel) {
    if (channel || p !== pc) {
      c.close();
      return;
    }
    channel = c;
    c.binaryType = 'arraybuffer';
    c.onclose = () => {
      if (pc === p) close();
    };
    c.onopen = async () => {
      const fingerprints = [p.localDescription!, p.remoteDescription!]
        .map((x) => x.sdp.match(/^a=fingerprint:sha-256 (.+)$/im)?.[1])
        .sort();
      if (fingerprints.some((x) => !x)) {
        close();
        return;
      }
      const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(fingerprints.join('|')));
      if (pc !== p) return;
      status.textContent =
        'Compare on both screens · ' + new DataView(hash).getUint32(0).toString(16).padStart(8, '0');
      accept.disabled = false;
    };
    let kind = '',
      size = 0,
      parts: Uint8Array<ArrayBuffer>[] = [];
    c.onmessage = ({ data }) => {
      if (pc !== p) return;
      if (data === 'ok') {
        other = true;
        ready();
        return;
      }
      if (!verified || !other) return close();
      if (!kind && (data === 'text' || (host && data === 'audio'))) {
        kind = data;
        return;
      }
      if (
        kind &&
        data instanceof ArrayBuffer &&
        data.byteLength > 0 &&
        (size += data.byteLength) <= 1500000 &&
        parts.length < 128
      ) {
        parts.push(new Uint8Array(data));
        return;
      }
      if (kind && size && data === 'end') {
        const all = new Uint8Array(size);
        let i = 0;
        for (const a of parts) {
          all.set(a, i);
          i += a.length;
        }
        const audio = kind === 'audio';
        kind = '';
        parts = [];
        size = 0;
        if (audio && new TextDecoder().decode(all.slice(0, 4)) !== 'RIFF') return close();
        receive(audio ? all.buffer : new TextDecoder().decode(all).slice(0, 200000));
        return;
      }
      close();
    };
  }
  async function local(p: RTCPeerConnection) {
    await p.setLocalDescription();
    if (p.iceGatheringState !== 'complete')
      await new Promise<void>((done) => {
        p.onicegatheringstatechange = () => {
          if (p.iceGatheringState === 'complete') done();
        };
        setTimeout(done, 3500);
      });
    const code = await encode(p.localDescription!.sdp),
      url = await QR.toDataURL(code, { width: 680, errorCorrectionLevel: 'L' });
    if (p !== pc) return;
    out.value = code;
    qr.src = url;
    qr.style.display = 'block';
  }
  async function init() {
    if (pc) throw Error('Disconnect before pairing again.');
    const p = (pc = new RTCPeerConnection({ iceServers: [] }));
    timer = setTimeout(close, 600000);
    p.onconnectionstatechange = () => {
      if (p === pc && ['failed', 'closed', 'disconnected'].includes(p.connectionState)) close();
    };
    start.disabled = true;
    connect.disabled = stop.disabled = false;
    status.textContent = 'Pairing · exchange both codes privately';
    if (host) {
      bind(p, p.createDataChannel('pocket'));
      await local(p);
    } else p.ondatachannel = (e) => bind(p, e.channel);
  }
  close();
  window.addEventListener('pagehide', close);
  return () => {
    window.removeEventListener('pagehide', close);
    close();
    root.replaceChildren();
  };
}
