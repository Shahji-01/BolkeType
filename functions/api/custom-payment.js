import { binding } from '../../services/contributions/d1.mjs';

const origins = ['https://bolketype.shahji.dev', 'https://bolketype.pages.dev'];
const reply = (status, url) =>
  globalThis.Response.json(url ? { url } : {}, {
    status,
    headers: { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' },
  });

// Limit link creation before calling Razorpay. Keep only a rotating keyed network hash.
async function reserve(env, address) {
  const db = binding(env.DB);
  const encoder = new globalThis.TextEncoder();
  const key = await globalThis.crypto.subtle.importKey(
    'raw',
    encoder.encode(env.RAZORPAY_KEY_SECRET),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const hour = Math.floor(Date.now() / 3600000);
  const bytes = await globalThis.crypto.subtle.sign(
    'HMAC',
    key,
    encoder.encode('link-rate/' + hour + '/' + address),
  );
  const bucket = globalThis.btoa(String.fromCharCode(...new Uint8Array(bytes)));
  await db(
    'CREATE TABLE IF NOT EXISTS link_limits(hour INTEGER,bucket TEXT,n INTEGER,PRIMARY KEY(hour,bucket)) STRICT',
  );
  await db('DELETE FROM link_limits WHERE hour<?', hour);
  return (
    await db(
      `INSERT INTO link_limits SELECT ?,?,1 WHERE (SELECT coalesce(sum(n),0) FROM link_limits WHERE hour=?)<500
    ON CONFLICT(hour,bucket) DO UPDATE SET n=n+1 WHERE n<10 RETURNING n`,
      hour,
      bucket,
      hour,
    )
  ).length;
}

export async function onRequest({ request, env }) {
  const origin = new globalThis.URL(request.url).origin;
  if (!origins.includes(origin) || env.PAYMENT_ENV !== 'production' || env.SITE_PAYMENTS_CONFIRMED !== 'true')
    return reply(404);
  if (request.method !== 'POST') return reply(405);
  if (request.headers.get('Origin') !== origin || request.headers.get('Content-Type') !== 'application/json')
    return reply(403);
  const length = Number(request.headers.get('Content-Length'));
  if (!Number.isInteger(length) || length < 1 || length > 64) return reply(413);
  let input;
  try {
    input = await request.json();
  } catch {
    return reply(400);
  }
  if (
    !input ||
    Object.keys(input).length !== 1 ||
    typeof input.rupees !== 'string' ||
    !/^(?:[1-9]\d{0,4}|100000)$/.test(input.rupees)
  )
    return reply(400);
  const address = request.headers.get('CF-Connecting-IP');
  if (!address || !env.RAZORPAY_KEY_ID?.startsWith('rzp_live_') || !env.RAZORPAY_KEY_SECRET)
    return reply(503);
  try {
    if (!(await reserve(env, address))) return reply(429);
    const amount = Number(input.rupees) * 100;
    const response = await globalThis.fetch('https://api.razorpay.com/v1/payment_links', {
      method: 'POST',
      redirect: 'manual',
      signal: globalThis.AbortSignal.timeout(8000),
      headers: {
        Authorization: 'Basic ' + globalThis.btoa(env.RAZORPAY_KEY_ID + ':' + env.RAZORPAY_KEY_SECRET),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        currency: 'INR',
        amount,
        accept_partial: false,
        callback_url: 'https://bolketype.shahji.dev/api/thanks',
        callback_method: 'get',
        description: 'BolKe Type contribution',
        expire_by: Math.floor(Date.now() / 1000) + 3600,
        notify: { sms: false, email: false },
        reminder_enable: false,
      }),
    });
    if (!response.ok) return reply(502);
    const link = await response.json();
    if (
      link.amount !== amount ||
      link.currency !== 'INR' ||
      link.status !== 'created' ||
      link.accept_partial !== false ||
      typeof link.short_url !== 'string' ||
      !/^https:\/\/rzp\.io\/(?:i|l|rpl|rzp)\/[a-zA-Z0-9_-]+$/.test(link.short_url)
    )
      return reply(502);
    return reply(201, link.short_url);
  } catch {
    return reply(503);
  }
}
