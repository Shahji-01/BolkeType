import { binding } from '../../services/contributions/d1.mjs';
import { ledger, razorpay, webhook } from '../../services/contributions/ledger.mjs';
import { queueEvent, drain } from '../../services/contributions/contribution-mail.mjs';

export async function onRequest({ request, env, waitUntil }) {
  const reply = (status) =>
    new globalThis.Response(null, { status, headers: { 'Cache-Control': 'no-store' } });
  if (request.method !== 'POST') return reply(405);
  if (env.PAYMENT_ENV !== 'production') return reply(404);
  try {
    const db = binding(env.DB);
    const store = ledger(db, razorpay(env), async (kind, item) => {
      if (await queueEvent(env, db, kind, item)) waitUntil(drain(env));
    });
    return reply(await webhook(request, env, store));
  } catch {
    return reply(503);
  }
}
