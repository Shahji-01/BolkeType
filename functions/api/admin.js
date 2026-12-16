import { binding } from '../../services/contributions/d1.mjs';
import { ledger, razorpay } from '../../services/contributions/ledger.mjs';
import { reconcile, report, providerPage } from '../../services/contributions/reconcile.mjs';
import { dashboard } from '../../services/contributions/dashboard.mjs';
import { insights, snapshot } from '../../services/contributions/insights.mjs';
import { inbox } from '../../services/contributions/inbox.mjs';
import { ownerMail } from '../../services/contributions/alerts.mjs';
import {
  configureMail,
  mailReport,
  paymentTrace,
  queueEvent,
  drain,
} from '../../services/contributions/contribution-mail.mjs';

const headers = {
  'Cache-Control': 'private, no-store',
  'X-Robots-Tag': 'noindex, nofollow',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
};
const json = (data, status = 200) => globalThis.Response.json(data, { headers, status });
const domains = ['https://bolketype.shahji.dev', 'https://admin.bolketype.shahji.dev'];
const tokenFormat = /^[A-Za-z0-9_-]{43,128}$/;
export async function onRequest({ request, env, waitUntil }) {
  const url = new globalThis.URL(request.url);
  if (
    env.PAYMENT_ENV !== 'production' ||
    !domains.includes(url.origin) ||
    !tokenFormat.test(env.BOLKE_ADMIN_TOKEN || '')
  )
    return json({ error: 'Dashboard unavailable.' }, 404);
  if (request.method === 'GET') {
    const nonce = globalThis.crypto.randomUUID();
    return new globalThis.Response(dashboard(nonce), {
      headers: {
        ...headers,
        'Content-Type': 'text/html; charset=utf-8',
        'Content-Security-Policy':
          "default-src 'none'; script-src 'nonce-" +
          nonce +
          "'; style-src 'nonce-" +
          nonce +
          "'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
      },
    });
  }
  if (
    request.method !== 'POST' ||
    request.headers.get('Origin') !== url.origin ||
    request.headers.get('Content-Type') !== 'application/json'
  )
    return json({ error: 'Invalid request.' }, 403);
  const auth = request.headers.get('Authorization') || '';
  const enc = new globalThis.TextEncoder();
  const digest = (text) => globalThis.crypto.subtle.digest('SHA-256', enc.encode(text));
  if (
    !auth.startsWith('Bearer ') ||
    !tokenFormat.test(auth.slice(7)) ||
    !globalThis.crypto.subtle.timingSafeEqual(
      await digest(auth.slice(7)),
      await digest(env.BOLKE_ADMIN_TOKEN),
    )
  )
    return json({ error: 'Check your admin token.' }, 401);
  try {
    const data = await request.json();
    if (['reviewEmail', 'sendEmail'].includes(data.action)) {
      const result = await ownerMail(env, data);
      return json(result, result.error ? 400 : 200);
    }
    const page = Number.isSafeInteger(data.page) && data.page >= 0 && data.page <= 100000 ? data.page : 0;
    const db = binding(env.DB);
    if (['insights', 'idea'].includes(data.action)) {
      if (data.action === 'insights') await snapshot(env).catch(() => {});
      return json(await insights(env, data));
    }
    if (['inbox', 'investigate', 'resolve', 'reopen', 'deleteMessage'].includes(data.action)) {
      return json(await inbox(env, page, data.action, data.id));
    }
    if (data.action === 'toggleMail') {
      if (data.confirmed !== true || typeof data.enabled !== 'boolean')
        return json({ error: 'Confirm the email setting.' }, 400);
      await configureMail(env, data.enabled);
      return json(await mailReport(env));
    }
    if (data.action === 'mailActivity') return json(await mailReport(env));
    if (data.action === 'trace') return json(await paymentTrace(env, data.id));
    if (data.action === 'processMail') {
      await drain(env);
      return json(await mailReport(env));
    }
    const store = ledger(
      db,
      (id) => razorpay(env)(id),
      async (kind, item) => {
        if (await queueEvent(env, db, kind, item)) waitUntil(drain(env));
      },
    );
    let message = '';
    let more = false;
    switch (data.action) {
      case 'provider':
        return json(await providerPage(env, page, data.until));
      case 'report':
        break;
      case 'sync':
        ({ more } = await reconcile(env));
        message = more ? 'Syncing the next batch…' : 'Payments and refunds checked.';
        break;
      case 'verify':
        if (!Number.isSafeInteger(data.paise) && !Number.isSafeInteger(data.rupees))
          return json({ error: 'Invalid amount.' }, 400);
        message = await store.verify(data.id, data.paise ?? data.rupees * 100);
        break;
      case 'approve':
        await store.approve(data);
        message = 'Sponsor published.';
        break;
      case 'remove':
        message = (await store.remove(data.id)) ? 'Listing removed.' : 'No active listing found.';
        break;
      default:
        return json({ error: 'Unknown action.' }, 400);
    }
    return json({ ...(await report(env, page, data.filters)), message, more });
  } catch {
    return json(
      {
        error:
          'Could not complete that request. Check the payment details, Razorpay credentials and D1 binding, then refresh.',
      },
      503,
    );
  }
}
