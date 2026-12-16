const idPattern = /^pay_[A-Za-z0-9]{1,64}$/;
const aliasPattern = /^[\p{L}\p{M}\p{N} .'’&_-]{1,48}$/u;
const minimum = 111100;
const encoder = new globalThis.TextEncoder();
const subtle = globalThis.crypto.subtle;
export async function key(id) {
  if (!idPattern.test(id)) throw Error('Invalid payment reference');
  const digest = await subtle.digest('SHA-256', encoder.encode(id));
  return Array.from(new Uint8Array(digest), (x) => x.toString(16).padStart(2, '0')).join('');
}

function client(env, request) {
  const { RAZORPAY_KEY_ID: user, RAZORPAY_KEY_SECRET: secret } = env;
  if (!user?.startsWith('rzp_live_') || !secret) throw Error('Live Razorpay configuration required');
  return async (path) => {
    const response = await request('https://api.razorpay.com/v1/' + path, {
      headers: { Authorization: 'Basic ' + globalThis.btoa(user + ':' + secret) },
      signal: AbortSignal.timeout(3000),
      redirect: 'manual',
    });
    if (!response.ok) throw Error('Could not confirm payment');
    return response.json();
  };
}

export function razorpay(env, request = fetch) {
  const get = client(env, request);
  return async (id) => {
    if (!idPattern.test(id)) throw Error('Invalid payment reference');
    return get('payments/' + id);
  };
}

export function collections(env, request = fetch) {
  const get = client(env, request);
  return async (source, params) => {
    if (!['payments', 'refunds'].includes(source)) throw Error('Unknown collection');
    const data = await get(source + '?' + new URLSearchParams(params));
    if (!Array.isArray(data.items) || data.items.length !== data.count || data.count > params.count)
      throw Error('Incomplete provider response');
    return data.items;
  };
}

export function captured(p, id, amount) {
  return (
    p.id === id &&
    p.currency === 'INR' &&
    p.amount === amount &&
    Number.isSafeInteger(amount) &&
    amount > 0 &&
    p.status === 'captured' &&
    p.captured === true &&
    p.amount_refunded === 0 &&
    !p.refund_status
  );
}

// Forget old amounts while preserving approved listings and permanent refund markers.
export async function expire(db) {
  await db(
    'UPDATE contributions SET amount=NULL,expires=NULL WHERE expires IS NOT NULL AND expires<=unixepoch() AND alias IS NOT NULL',
  );
  await db('DELETE FROM contributions WHERE expires IS NOT NULL AND expires<=unixepoch() AND alias IS NULL');
}

export const insertCapture =
  'INSERT INTO contributions(reference,amount,expires) VALUES(?,?,unixepoch()+7776000) ON CONFLICT(reference) DO NOTHING';
export const blockPayment =
  'INSERT INTO contributions(reference,blocked) VALUES(?,1) ON CONFLICT(reference) DO UPDATE SET blocked=1,amount=NULL,expires=NULL,alias=NULL,since=NULL WHERE blocked=0';

export function ledger(db, lookup, onEvent) {
  return {
    async status(id) {
      const [row] = await db(
        'SELECT amount,blocked,expires FROM contributions WHERE reference=?',
        await key(id),
      );
      if (row?.blocked) return 'Blocked. Review refunds and disputes.';
      if (!row?.amount || row.expires <= Date.now() / 1000) return 'No active record. Check Razorpay.';
      return 'Verified capture in INR ' + (row.amount / 100).toFixed(2);
    },
    async verify(id, amount) {
      const ref = await key(id);
      const payment = await lookup(id);
      if (!captured(payment, id, amount)) {
        if (payment.id === id && (payment.amount_refunded > 0 || payment.status === 'refunded')) {
          await this.revoke(id);
          return 'Refunded. Listing removed.';
        }
        throw Error('Capture not confirmed');
      }
      await expire(db);
      await db(insertCapture, ref, amount);
      await onEvent?.('capture', payment);
      return this.status(id);
    },
    async revoke(id, refund) {
      await db(blockPayment, await key(id));
      if (refund) await onEvent?.('refund', refund);
    },
    async remove(id) {
      const ref = await key(id);
      const rows = await db(
        'UPDATE contributions SET alias=NULL,since=NULL,expires=coalesce(expires,unixepoch()) WHERE reference=? AND alias IS NOT NULL RETURNING reference',
        ref,
      );
      await expire(db);
      return rows.length;
    },
    async approve({ id, name, email, rupees, consent, pageConfirmed }) {
      const ref = await key(id);
      if (
        consent !== true ||
        pageConfirmed !== true ||
        typeof name !== 'string' ||
        !aliasPattern.test(name) ||
        !name.trim() ||
        !email?.trim() ||
        !Number.isSafeInteger(rupees) ||
        rupees * 100 < minimum
      )
        throw Error('Check consent, page, name, email and sponsor minimum');
      const payment = await lookup(id);
      if (!captured(payment, id, rupees * 100) || payment.email?.toLowerCase() !== email.trim().toLowerCase())
        throw Error('Payment or contributor mismatch');
      const since = new Date(payment.created_at * 1000).getUTCFullYear();
      if (!Number.isInteger(since) || since < 2026 || since > new Date().getUTCFullYear())
        throw Error('Check payment date');
      // D1 executes this as one statement. A concurrent refund always wins.
      const rows = await db(
        `INSERT INTO contributions(reference,amount,expires,alias,since)
         VALUES(?,?,unixepoch()+7776000,?,?)
         ON CONFLICT(reference) DO UPDATE SET alias=excluded.alias,since=excluded.since
         WHERE blocked=0 AND (amount IS NULL OR amount=excluded.amount) RETURNING reference`,
        ref,
        payment.amount,
        name.trim(),
        since,
      );
      if (rows.length !== 1) throw Error('Listing blocked. Check refund or dispute status.');
      await onEvent?.('published', { id, amount: payment.amount, alias: name.trim() });
    },
  };
}

export async function listings(db) {
  return db(
    'SELECT alias AS name,since FROM contributions WHERE alias IS NOT NULL ORDER BY since DESC,alias',
  );
}

export async function webhook(request, env, payments) {
  const secret = env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret || !env.RAZORPAY_ACCOUNT_ID) return 503;
  if (request.method !== 'POST') return 405;
  const sig = request.headers.get('x-razorpay-signature') || '';
  if (!/^[a-f0-9]{64}$/i.test(sig)) return 401;
  const raw = await request.arrayBuffer();
  const signer = await subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['verify'],
  );
  const signature = Uint8Array.from(sig.match(/../g), (byte) => parseInt(byte, 16));
  if (!(await subtle.verify('HMAC', signer, signature, raw))) return 401;
  const { account_id, event, payload } = JSON.parse(new globalThis.TextDecoder().decode(raw));
  // The dashboard may show a bare merchant ID. Webhooks use the acc_ form.
  const configured = env.RAZORPAY_ACCOUNT_ID.trim();
  const expected = configured.startsWith('acc_') ? configured : 'acc_' + configured;
  if (!/^acc_[A-Za-z0-9]+$/.test(expected) || account_id !== expected) return 403;
  const p = payload?.payment?.entity;
  if (event === 'payment.captured') {
    if (!idPattern.test(p?.id) || p.currency !== 'INR') return 204;
    await payments.verify(p.id, p.amount);
  } else if (['refund.processed', 'payment.dispute.created', 'payment.dispute.lost'].includes(event)) {
    const id =
      event === 'refund.processed'
        ? payload?.refund?.entity?.payment_id
        : payload?.dispute?.entity?.payment_id;
    if (!idPattern.test(id || p?.id)) return 400;
    await payments.revoke(id || p.id, event === 'refund.processed' ? payload?.refund?.entity : undefined);
  }
  return 204;
}
