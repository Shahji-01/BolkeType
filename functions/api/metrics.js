import { binding } from '../../services/contributions/d1.mjs';
import { setup, board, record } from '../../services/contributions/insights.mjs';
export async function onRequest({ request, env }) {
  const reply = (data, status = 200) =>
    globalThis.Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
  const origin = new globalThis.URL(request.url).origin;
  if (origin !== 'https://bolketype.shahji.dev' || env.PAYMENT_ENV !== 'production') return reply({}, 404);
  try {
    if (request.method === 'GET')
      return reply(
        await board(binding(env.DB)).catch(async (error) => {
          if (!String(error).includes('no such table')) throw error;
          return board(await setup(env));
        }),
      );
    if (
      request.method !== 'POST' ||
      request.headers.get('Content-Type') !== 'application/json' ||
      Number(request.headers.get('Content-Length')) > 512
    )
      return reply({}, 400);
    const raw = await request.text();
    if (raw.length > 512) return reply({}, 400);
    let data;
    try {
      data = JSON.parse(raw);
    } catch {
      return reply({}, 400);
    }
    if (!data || typeof data.kind !== 'string') return reply({}, 400);
    if (
      request.headers.get('Origin') !== origin &&
      !(data.kind === 'usage' && !request.headers.has('Origin'))
    )
      return reply({}, 403);
    const ok = await record(env, data).catch(async (error) => {
      if (!String(error).includes('no such table')) throw error;
      await setup(env);
      return record(env, data);
    });
    if (!ok) return reply({}, 400);
    return reply({ ok: true });
  } catch {
    return reply({}, 503);
  }
}
