import { alertsEnabled, prepare, reserve, deliver } from './alerts.mjs';
import { binding } from './d1.mjs';
import { key, captured, razorpay } from './ledger.mjs';
import { customerEmail } from './support-email.mjs';

const encoder = new globalThis.TextEncoder();
const crypto = globalThis.crypto;
const day = 86400;
const now = () => Math.floor(Date.now() / 1000);
const money = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});
const address = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const schema = `CREATE TABLE IF NOT EXISTS contribution_mail(
  id TEXT PRIMARY KEY, reference TEXT NOT NULL, kind TEXT NOT NULL, payload TEXT,
  created INTEGER NOT NULL DEFAULT(unixepoch()), outcome TEXT, retry_after INTEGER NOT NULL DEFAULT 0
) STRICT`;
const settings = `CREATE TABLE IF NOT EXISTS mail_settings(
  singleton INTEGER PRIMARY KEY CHECK(singleton=1), started INTEGER
) STRICT`;

export async function enabledSince(db) {
  await db(settings);
  return (await db('SELECT started FROM mail_settings WHERE singleton=1'))[0]?.started;
}

export async function configureMail(env, enabled) {
  const db = binding(env.DB);
  if (typeof enabled !== 'boolean' || (enabled && (!alertsEnabled(env) || !env.RAZORPAY_KEY_SECRET)))
    throw Error('Check mail settings');
  await db(settings);
  await db(schema);
  await db('CREATE INDEX IF NOT EXISTS mail_pending ON contribution_mail(outcome,created)');
  await prepare(db);
  await db(
    `INSERT INTO mail_settings(singleton,started) VALUES(1,?)
    ON CONFLICT(singleton) DO UPDATE SET started=CASE WHEN excluded.started IS NULL THEN NULL ELSE coalesce(started,excluded.started) END`,
    enabled ? now() : null,
  );
  if (!enabled)
    await db("UPDATE contribution_mail SET payload=NULL,outcome='cancelled' WHERE outcome IS NULL");
}

export async function mailReport(env) {
  const db = binding(env.DB);
  const started = await enabledSince(db);
  if (!started) return { started: null, rows: [] };
  const rows = await db(`SELECT substr(m.reference,1,12) AS ref,m.kind,m.created,
    coalesce(m.outcome,CASE WHEN a.state='sending' AND a.attempted<unixepoch()-60 THEN 'unconfirmed' ELSE a.state END,'queued') AS state
    FROM contribution_mail m LEFT JOIN brevo_alerts a ON m.id=a.id ORDER BY m.created DESC,m.id LIMIT 30`);
  const [usage] = await db('SELECT count(*) AS used FROM brevo_alerts WHERE attempted>=unixepoch()-86400');
  return { started, rows, used: usage.used };
}

export async function paymentTrace(env, id) {
  const ref = await key(id),
    db = binding(env.DB);
  const p = await razorpay(env)(id);
  if (p.id !== id || p.currency !== 'INR') throw Error('Payment unavailable');
  const [row] = await db('SELECT amount,blocked,alias FROM contributions WHERE reference=?', ref);
  const started = await enabledSince(db);
  const rows = started
    ? await db(
        `SELECT m.kind, m.created, coalesce(m.outcome,CASE WHEN a.state='sending' AND a.attempted<unixepoch()-60 THEN 'unconfirmed' ELSE a.state END,'queued') AS state FROM contribution_mail m LEFT JOIN brevo_alerts a ON a.id=m.id WHERE m.reference=? ORDER BY m.created`,
        ref,
      )
    : [];
  return {
    ref: ref.slice(0, 12),
    amount: p.amount,
    status: p.status,
    ledger: row?.blocked
      ? 'Blocked'
      : !row
        ? 'Missing'
        : row.amount === p.amount
          ? 'Matched'
          : 'Check amount or expiry',
    alias: row?.alias || null,
    eligibility:
      p.status !== 'captured'
        ? 'Check payment status in Razorpay'
        : !started
          ? 'Automation off'
          : p.created_at < started
            ? 'Capture predates activation'
            : !p.email
              ? 'No checkout email'
              : rows.length
                ? 'See email events'
                : 'No event yet. Sync payments.',
    rows,
  };
}

// A short-lived encrypted lookup reference lets the worker recheck the payment
// before delivery without storing payer email, name or an unprotected provider ID.
async function cipher(env) {
  const bytes = await crypto.subtle.digest(
    'SHA-256',
    encoder.encode('bolketype/mail/v1/' + env.RAZORPAY_KEY_SECRET),
  );
  return crypto.subtle.importKey('raw', bytes, 'AES-GCM', false, ['encrypt', 'decrypt']);
}
async function seal(env, id, data) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const bytes = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: encoder.encode(id) },
    await cipher(env),
    encoder.encode(JSON.stringify(data)),
  );
  return globalThis.btoa(String.fromCharCode(...iv, ...new Uint8Array(bytes)));
}
async function open(env, job) {
  const bytes = Uint8Array.from(globalThis.atob(job.payload), (c) => c.charCodeAt(0));
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: bytes.slice(0, 12), additionalData: encoder.encode(job.id) },
    await cipher(env),
    bytes.slice(12),
  );
  return JSON.parse(new globalThis.TextDecoder().decode(plain));
}

export const enqueueSQL = `INSERT OR IGNORE INTO contribution_mail(id,reference,kind,payload)
  SELECT value->>'id',value->>'reference',value->>'kind',value->>'payload' FROM json_each(?)
  WHERE (SELECT started FROM mail_settings WHERE singleton=1)=?`;

export async function jobs(env, started, kind, item) {
  if (!started) return [];
  const refund = kind === 'refund';
  const paymentId = refund ? item.payment_id : item.id;
  if (
    kind !== 'published' &&
    (!Number.isInteger(item.created_at) ||
      item.created_at < Math.max(started, now() - 2 * day) ||
      item.created_at > now() + 300)
  )
    return [];
  if (
    refund &&
    (item.status !== 'processed' ||
      item.currency !== 'INR' ||
      !/^rfnd_[a-zA-Z0-9]+$/.test(item.id) ||
      !Number.isSafeInteger(item.amount) ||
      item.amount <= 0)
  )
    return [];
  if (kind === 'capture' && !captured(item, paymentId, item.amount)) return [];
  const reference = await key(paymentId);
  const event = refund ? await key('pay_' + item.id.slice(5)) : reference;
  const kinds = kind === 'capture' ? [item.amount >= 111100 ? 'sponsor' : 'thanks', 'owner'] : [kind];
  return Promise.all(
    kinds.map(async (type) => {
      const id = 'txn-' + type + '-' + event;
      const payload = await seal(env, id, { paymentId, amount: item.amount, alias: item.alias });
      return { id, reference, kind: type, payload };
    }),
  );
}

export async function queueEvent(env, db, kind, item) {
  const started = await enabledSince(db);
  const rows = await jobs(env, started, kind, item);
  if (rows.length) await db(enqueueSQL, JSON.stringify(rows), started);
  return rows.length;
}

export function contributionEmail(kind, amount, alias, reference = '') {
  const value = money.format(amount / 100);
  const notes = {
    7100: 'Coffee aa gayi! Byte’s got a fresh cup and a little extra energy for the next update.',
    29900: 'Pizza party pakki! Byte saved you the first slice.',
    49900: 'Dil se thanks! You’ve given Byte a little more room to grow.',
  };
  const body = {
    thanks:
      'Thank you for contributing ' +
      value +
      ' to BolKe Type. Your support helps me keep voice typing free and improve it for everyone.\n\n' +
      (notes[amount] || 'Dil se shukriya! Every bit of support makes Byte smile.'),
    sponsor:
      'Thank you for contributing ' +
      value +
      '. Byte says, “Aap toh star ho!” Your support helps keep BolKe Type free.\n\nWould you like a spot on the sponsor wall? Reply with the exact name you want displayed and confirm we may publish that name and the year. I’ll review it personally. If you prefer to stay private, there’s nothing to do.',
    published:
      'You’re on the sponsor wall as “' +
      alias +
      '”. Byte says, “Ab toh team wali feeling aa rahi hai!”\n\nThank you for backing BolKe Type. Reply anytime to change or remove your credit.',
    refund:
      'Razorpay has processed a refund of ' +
      value +
      ' to your original payment method. Your bank or payment provider may take additional time to show the credit.\n\nIf you have a question, reply with your payment reference. Please keep PINs, passwords and OTPs private.',
    owner:
      'A ' +
      value +
      (amount >= 111100 ? ' sponsorship' : ' contribution') +
      ' was verified.\n\nDashboard reference: ' +
      reference.slice(0, 12) +
      (amount >= 111100 ? '\nWait for explicit consent before publishing a sponsor name.' : ''),
  }[kind];
  return customerEmail({ kind: kind === 'refund' ? 'processed' : kind, body });
}

export async function drain(env, limit = 3) {
  if (!alertsEnabled(env)) return;
  const db = binding(env.DB);
  const started = await enabledSince(db);
  if (!started) return;
  await db('DELETE FROM contribution_mail WHERE created<unixepoch()-7776000');
  await db(
    "UPDATE contribution_mail SET outcome='expired',payload=NULL WHERE outcome IS NULL AND created<unixepoch()-172800",
  );
  const pending = await db(
    `SELECT m.* FROM contribution_mail m LEFT JOIN brevo_alerts a ON a.id=m.id
    WHERE m.outcome IS NULL AND m.retry_after<=unixepoch() AND (a.id IS NULL OR (a.state='queued' AND (a.attempted IS NULL OR a.attempted<unixepoch()-300)))
    ORDER BY m.created, m.kind='owner' LIMIT ?`,
    limit,
  );
  let advanced = 0;
  for (const job of pending) {
    const finish = (outcome) =>
      db('UPDATE contribution_mail SET outcome=?,payload=NULL WHERE id=?', outcome, job.id);
    let data;
    try {
      data = await open(env, job);
    } catch {
      await finish('key changed');
      continue;
    }
    let p;
    const defer = () => db('UPDATE contribution_mail SET retry_after=unixepoch()+300 WHERE id=?', job.id);
    try {
      p = await razorpay(env)(data.paymentId);
    } catch {
      await defer();
      continue;
    }
    if (p.id !== data.paymentId || p.currency !== 'INR') {
      await finish('mismatch');
      continue;
    }
    const [row] = await db('SELECT amount,blocked,alias FROM contributions WHERE reference=?', job.reference);
    if (job.kind === 'refund') {
      if (!row?.blocked || !(p.amount_refunded >= data.amount)) {
        await defer();
        continue;
      }
    } else if (
      !row ||
      row.blocked ||
      !captured(p, data.paymentId, data.amount) ||
      (job.kind === 'published' ? row.alias !== data.alias : row.amount !== data.amount) ||
      (job.kind === 'sponsor' && row.alias)
    ) {
      await finish('cancelled');
      continue;
    }
    const recipient = job.kind === 'owner' ? env.SUPPORT_ALERT_EMAIL : p.email;
    if (typeof recipient !== 'string' || !address.test(recipient)) {
      await finish('missing email');
      continue;
    }
    await db('INSERT OR IGNORE INTO brevo_alerts(id) VALUES(?)', job.id);
    if (!(await reserve(db, job.id)).length) continue;
    if (
      !(
        await db(
          `SELECT m.id FROM contribution_mail m JOIN contributions c ON c.reference=m.reference
      WHERE m.id=? AND m.outcome IS NULL AND (SELECT started FROM mail_settings WHERE singleton=1)=?
      AND c.blocked=? AND (m.kind<>'published' OR c.alias=?)`,
          job.id,
          started,
          job.kind === 'refund' ? 1 : 0,
          data.alias ?? null,
        )
      ).length
    ) {
      await finish('cancelled');
      continue;
    }
    let state = 'unknown';
    try {
      const id = Array.from(
        new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(job.id))),
        (x) => x.toString(16).padStart(2, '0'),
      ).join('');
      const uuid = [
        id.slice(0, 8),
        id.slice(8, 12),
        '4' + id.slice(13, 16),
        '8' + id.slice(17, 20),
        id.slice(20, 32),
      ].join('-');
      const response = await deliver(
        env,
        uuid,
        recipient,
        env.SUPPORT_ALERT_FROM,
        contributionEmail(job.kind, data.amount, data.alias, job.reference),
      );
      if (response.status === 201 && (await response.json()).messageId) state = 'accepted';
      else if (response.status === 429 || response.status >= 500) state = 'queued';
      else if (response.status >= 400) state = 'rejected';
    } catch {
      /* Never repeat a send with an ambiguous result. */
    }
    await db('UPDATE brevo_alerts SET state=? WHERE id=?', state, job.id);
    if (state !== 'queued') await finish(state);
    if (state === 'queued') return false;
    advanced++;
  }
  return advanced > 0 && pending.length === limit;
}
