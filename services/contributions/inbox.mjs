import { binding } from './d1.mjs';
import { alertsEnabled } from './alerts.mjs';

const topics = ['Feedback', 'Question', 'Custom request', 'Bug report'];
const replyPattern =
  /^(?!.*\.\.)[a-zA-Z0-9_%+-][a-zA-Z0-9._%+-]{0,63}(?<!\.)@(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,63}$/;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
async function prepare(env) {
  const db = binding(env.DB);
  await db(`CREATE TABLE IF NOT EXISTS support_messages(
  id TEXT PRIMARY KEY,topic TEXT NOT NULL,body TEXT NOT NULL,reply TEXT NOT NULL,created INTEGER NOT NULL DEFAULT(unixepoch()),
  resolved INTEGER NOT NULL DEFAULT 0, bucket TEXT, name TEXT NOT NULL DEFAULT '') STRICT`);
  const hasName = async () =>
    (await db('PRAGMA table_info(support_messages)')).some((c) => c.name === 'name');
  if (!(await hasName())) {
    try {
      await db("ALTER TABLE support_messages ADD COLUMN name TEXT NOT NULL DEFAULT ''");
    } catch (error) {
      // Another request may have upgraded the existing inbox concurrently.
      if (!(await hasName())) throw error;
    }
  }
  await db('CREATE INDEX IF NOT EXISTS support_created ON support_messages(created)');
  await db('CREATE INDEX IF NOT EXISTS support_bucket ON support_messages(bucket) WHERE bucket IS NOT NULL');
  await db('DELETE FROM support_messages WHERE created<unixepoch()-7776000');
  await db('UPDATE support_messages SET bucket=NULL WHERE bucket IS NOT NULL AND created<unixepoch()-86400');
  return db;
}
export async function receive(env, data, address) {
  const body = typeof data?.message === 'string' ? data.message.trim() : '';
  const reply = typeof data?.reply === 'string' ? data.reply.trim() : '';
  const name = typeof data?.name === 'string' ? data.name.trim() : '';
  if (
    !topics.includes(data?.topic) ||
    !uuid.test(data?.id) ||
    !body ||
    body.length > 500 ||
    reply.length > 254 ||
    !replyPattern.test(reply) ||
    name.length > 80 ||
    /[\p{Cc}\p{Zl}\p{Zp}]/u.test(name) ||
    data.website
  )
    return 400;
  const enc = new globalThis.TextEncoder();
  const salt = env.BOLKE_ADMIN_TOKEN || env.RAZORPAY_WEBHOOK_SECRET;
  if (!salt || !address) return 503;
  const secret = await globalThis.crypto.subtle.importKey(
    'raw',
    enc.encode(salt),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const hash = await globalThis.crypto.subtle.sign(
    'HMAC',
    secret,
    enc.encode('feedback-rate/' + Math.floor(Date.now() / 86400000) + '/' + address),
  );
  const bucket = globalThis.btoa(String.fromCharCode(...new Uint8Array(hash)));
  const db = await prepare(env);
  const rows = await db(
    `INSERT INTO support_messages(id,topic,body,reply,name,bucket)
   SELECT ?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM support_messages WHERE bucket=?)<5
   AND (SELECT COUNT(*) FROM support_messages WHERE created>unixepoch()-86400)<500
   ON CONFLICT(id) DO NOTHING RETURNING id`,
    data.id,
    data.topic,
    body,
    reply,
    name,
    bucket,
    bucket,
  );
  if (rows.length) return 201;
  const existing = await db(
    'SELECT id FROM support_messages WHERE id=? AND topic=? AND body=? AND reply=? AND name=?',
    data.id,
    data.topic,
    body,
    reply,
    name,
  );
  return existing.length ? 200 : 429;
}

export async function inbox(env, page, action, id) {
  const db = await prepare(env);
  await db(
    'CREATE TABLE IF NOT EXISTS issue_events(id INTEGER PRIMARY KEY,message TEXT,status TEXT,created INTEGER DEFAULT(unixepoch())) STRICT',
  );
  await db(
    'DELETE FROM issue_events WHERE NOT EXISTS(SELECT 1 FROM support_messages WHERE support_messages.id=issue_events.message)',
  );
  if (action !== 'inbox') {
    if (!uuid.test(id)) throw Error('Missing message ID');
    const statement = (sql, ...args) => env.DB.prepare(sql).bind(...args);
    const status = { resolve: 'Resolved', reopen: 'Reopened', investigate: 'Investigating' }[action];
    await env.DB.batch(
      action === 'deleteMessage'
        ? [
            statement('DELETE FROM issue_events WHERE message=?', id),
            statement('DELETE FROM support_messages WHERE id=?', id),
          ]
        : [
            statement(
              'INSERT INTO issue_events(message,status) SELECT id,? FROM support_messages WHERE id=?',
              status,
              id,
            ),
            statement('UPDATE support_messages SET resolved=? WHERE id=?', Number(action === 'resolve'), id),
          ],
    );
  }
  const messages = await db(
    'SELECT id,topic,body,reply,name,created,resolved FROM support_messages ORDER BY resolved,created DESC,id LIMIT 16 OFFSET ?',
    page * 15,
  );
  const [counts] = await db(
    'SELECT COUNT(*) AS total,count(CASE WHEN resolved=0 THEN 1 END) AS open FROM support_messages',
  );
  if (messages.length) {
    const events = await db(
      'SELECT message,status,created FROM issue_events WHERE message IN (' +
        messages.map(() => '?').join(',') +
        ') ORDER BY id DESC LIMIT 300',
      ...messages.map((m) => m.id),
    );
    for (const m of messages) m.history = events.filter((e) => e.message === m.id);
  }
  const alerts = alertsEnabled(env);
  if (
    alerts &&
    messages.length &&
    (await db("SELECT 1 FROM sqlite_master WHERE name='brevo_alerts'")).length
  ) {
    const states = await db(
      'SELECT id, state, attempted, queued FROM brevo_alerts WHERE id IN (' +
        messages.map(() => '?').join(',') +
        ')',
      ...messages.map((m) => m.id),
    );
    for (const m of messages) {
      const state = states.find((s) => s.id === m.id);
      if (!state) continue;
      if (state.state === 'accepted') m.alert = 'Accepted by Brevo';
      else if (state.state === 'rejected') m.alert = 'Rejected by Brevo';
      else if (
        state.state === 'unknown' ||
        (state.state === 'sending' && state.attempted * 1000 < Date.now() - 60000)
      )
        m.alert = 'Unconfirmed · check Brevo logs';
      else m.alert = m.resolved || state.queued * 1000 < Date.now() - 172800 ? 'Unsent' : 'Pending';
    }
  }
  return { messages: messages.slice(0, 15), alerts, page, next: messages.length > 15, ...counts };
}
