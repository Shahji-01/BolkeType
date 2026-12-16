import { receive } from '../../services/contributions/inbox.mjs';
import { notify } from '../../services/contributions/alerts.mjs';

export async function onRequest({ request, env, waitUntil }) {
  const respond = (status) =>
    globalThis.Response.json(
      { received: status === 201 || status === 200 },
      { status, headers: { 'Cache-Control': 'no-store' } },
    );
  const origin = new globalThis.URL(request.url).origin;
  if (
    env.PAYMENT_ENV !== 'production' ||
    !['https://bolketype.shahji.dev', 'https://bolketype.pages.dev'].includes(origin)
  )
    return respond(404);
  if (request.method !== 'POST') return respond(405);
  if (request.headers.get('Origin') !== origin || request.headers.get('Content-Type') !== 'application/json')
    return respond(403);
  if (!request.body || Number(request.headers.get('Content-Length')) > 4096) return respond(413);
  let body = '';
  try {
    const reader = request.body.getReader(),
      decoder = new globalThis.TextDecoder();
    let size = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 4096) {
        await reader.cancel();
        return respond(413);
      }
      body += decoder.decode(value, { stream: true });
    }
    body = JSON.parse(body + decoder.decode());
  } catch {
    return respond(400);
  }
  try {
    const status = await receive(env, body, request.headers.get('CF-Connecting-IP'));
    if (status === 201) waitUntil(notify(env, body.id));
    return respond(status);
  } catch {
    return respond(503);
  }
}
