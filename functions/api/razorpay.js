import { binding } from '../../services/contributions/d1.mjs';
import { ledger, razorpay, webhook } from '../../services/contributions/ledger.mjs';

export async function onRequest({ request, env }) {
  const reply = (status) =>
    new globalThis.Response(null, { status, headers: { 'Cache-Control': 'no-store' } });
  if (request.method !== 'POST') return reply(405);
  if (env.PAYMENT_ENV !== 'production') return reply(404);
  try {
    return reply(await webhook(request, env, ledger(binding(env.DB), razorpay(env))));
  } catch {
    return reply(503);
  }
}
