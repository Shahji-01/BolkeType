import { binding } from '../../services/contributions/d1.mjs';
import { listings } from '../../services/contributions/ledger.mjs';

export async function onRequest({ request, env }) {
  const headers = { 'Cache-Control': 'no-store' };
  if (request.method !== 'GET') return new globalThis.Response(null, { status: 405 });
  if (env.PAYMENT_ENV !== 'production') return globalThis.Response.json([], { headers });
  try {
    return globalThis.Response.json(await listings(binding(env.DB)), { headers });
  } catch {
    return globalThis.Response.json([], { headers, status: 503 });
  }
}
