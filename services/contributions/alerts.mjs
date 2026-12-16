import { supportEmail, customerEmail } from './support-email.mjs';
import { binding } from './d1.mjs';

// Owner-only mail is never queued for automatic delivery or attached to a payment.
export async function ownerMail(env, data) {
  const { id, kind, name, body, to } = data;
  if (!alertsEnabled(env)) return { error: 'Configure Brevo before composing mail.' };
  if (
    typeof id !== 'string' ||
    !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(id) ||
    typeof to !== 'string' ||
    to.length > 254 ||
    !/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(to) ||
    typeof name !== 'string' ||
    name.length > 80 ||
    /[\r\n]/.test(name) ||
    typeof body !== 'string' ||
    !body.trim() ||
    body.length > 3000 ||
    typeof kind !== 'string'
  )
    return { error: 'Check the recipient, name and message.' };
  const content = customerEmail({ kind, name, body });
  if (data.action === 'reviewEmail') return { subject: content.subject, preview: content.textContent };
  if (data.action !== 'sendEmail' || data.confirmed !== true)
    return { error: 'Confirm the recipient before sending.' };
  const db = binding(env.DB);
  await prepare(db);
  const key = 'out-' + id;
  await db('INSERT OR IGNORE INTO brevo_alerts(id) VALUES(?)', key);
  if (!(await reserve(db, key)).length)
    return { error: 'Already submitted or daily limit reached. Check Brevo logs.' };
  try {
    const response = await deliver(env, id, to, env.SUPPORT_ALERT_FROM, content);
    if (response.status === 201 && (await response.json()).messageId) {
      await db("UPDATE brevo_alerts SET state='accepted' WHERE id=?", key);
      return { accepted: true };
    }
  } catch {
    // A timeout may follow a successful delivery. Never automatically repeat this send.
  }
  return { error: 'Delivery unconfirmed. Check Brevo logs before composing another message.' };
}

export function alertsEnabled(env) {
  return Boolean(
    env.PAYMENT_ENV === 'production' &&
    env.BREVO_API_KEY &&
    /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(env.SUPPORT_ALERT_FROM || '') &&
    /^[a-zA-Z0-9._%+-]+@gmail\.com$/i.test(env.SUPPORT_ALERT_EMAIL || ''),
  );
}

// Keep only delivery metadata. An unavailable mail service must never reject feedback.
export async function notify(env, id) {
  if (!alertsEnabled(env)) return;
  try {
    const db = binding(env.DB);
    await prepare(db);
    if (id) {
      await db('INSERT OR IGNORE INTO brevo_alerts(id) VALUES(?)', id);
    } else {
      await db('DELETE FROM brevo_alerts WHERE queued < unixepoch()-7776000');
      if (!(await db("SELECT 1 FROM brevo_alerts WHERE state='queued' LIMIT 1")).length) return;
    }
    // Retry explicit transient rejections only. An interrupted send may already have succeeded.
    const pending = await db(
      `SELECT a.id,m.topic,m.created,m.name,m.reply,m.body FROM brevo_alerts a JOIN support_messages m ON a.id=m.id
       WHERE a.state='queued' AND m.resolved=0 AND a.queued > unixepoch()-172800
       AND (a.attempted IS NULL OR a.attempted < unixepoch()-300)
       AND (? IS NULL OR a.id=?) ORDER BY a.queued LIMIT 4`,
      id ?? null,
      id ?? null,
    );
    for (const message of pending) {
      // Reserve quota atomically, including concurrent sends and uncertain deliveries.
      const claim = await db(
        `UPDATE brevo_alerts SET attempted=unixepoch(),state='sending' WHERE id=? AND state='queued'
         AND (attempted IS NULL OR attempted < unixepoch()-300)
         AND (SELECT COUNT(*) FROM brevo_alerts WHERE attempted>=unixepoch()-86400 AND id<>?)<300
         RETURNING id`,
        message.id,
        message.id,
      );
      if (!claim.length) continue;
      const response = await deliver(
        env,
        message.id,
        env.SUPPORT_ALERT_EMAIL,
        message.reply,
        supportEmail(message),
      );
      if (response.status === 201 && (await response.json()).messageId) {
        await db("UPDATE brevo_alerts SET state='accepted' WHERE id=?", message.id);
      } else {
        const state =
          response.status === 429 || response.status >= 500
            ? 'queued'
            : response.status >= 400
              ? 'rejected'
              : 'unknown';
        await db('UPDATE brevo_alerts SET state=? WHERE id=?', state, message.id);
        globalThis.console.warn('Support alert HTTP', response.status);
        if (state === 'queued') break;
      }
    }
  } catch {
    globalThis.console.warn('Support alert unavailable');
  }
}

async function prepare(db) {
  await db(`CREATE TABLE IF NOT EXISTS brevo_alerts(
      id TEXT PRIMARY KEY, queued INTEGER NOT NULL DEFAULT(unixepoch()),
      attempted INTEGER, state TEXT NOT NULL DEFAULT 'queued') STRICT`);
  await db('CREATE INDEX IF NOT EXISTS brevo_attempted ON brevo_alerts(attempted)');
  await db('CREATE INDEX IF NOT EXISTS brevo_pending ON brevo_alerts(state,queued)');
}
async function reserve(db, key) {
  const claim = await db(
    `UPDATE brevo_alerts SET attempted=unixepoch(),state='sending' WHERE id=? AND state='queued'
         AND (attempted IS NULL OR attempted < unixepoch()-300)
         AND (SELECT COUNT(*) FROM brevo_alerts WHERE attempted>=unixepoch()-86400 AND id<>?)<300
         RETURNING id`,
    key,
    key,
  );
  return claim;
}
function deliver(env, id, to, reply, content) {
  return globalThis.fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    redirect: 'manual',
    signal: globalThis.AbortSignal.timeout(4500),
    headers: {
      'api-key': env.BREVO_API_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      sender: { name: 'BolKe Type', email: env.SUPPORT_ALERT_FROM },
      to: [{ email: to }],
      replyTo: { email: reply },
      headers: { idempotencyKey: id },
      ...content,
    }),
  });
}
