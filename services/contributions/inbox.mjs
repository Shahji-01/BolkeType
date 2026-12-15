import { binding } from './d1.mjs';

const topics = ['Feedback', 'Question', 'Custom request', 'Bug report'];
const replyPattern = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
async function prepare(env) {
  const db = binding(env.DB);
  await db(`CREATE TABLE IF NOT EXISTS support_messages(
  id TEXT PRIMARY KEY,topic TEXT NOT NULL,body TEXT NOT NULL,reply TEXT NOT NULL,created INTEGER NOT NULL DEFAULT(unixepoch()),
  resolved INTEGER NOT NULL DEFAULT 0, bucket TEXT) STRICT`);
  await db('CREATE INDEX IF NOT EXISTS support_created ON support_messages(created)');
  await db('CREATE INDEX IF NOT EXISTS support_bucket ON support_messages(bucket) WHERE bucket IS NOT NULL');
  await db('DELETE FROM support_messages WHERE created<unixepoch()-7776000');
  await db('UPDATE support_messages SET bucket=NULL WHERE bucket IS NOT NULL AND created<unixepoch()-86400');
  return db;
}
export async function receive(env, data, address) {
  const body = typeof data?.message === 'string' ? data.message.trim() : '';
  const reply = typeof data?.reply === 'string' ? data.reply.trim() : '';
  if (
    !topics.includes(data?.topic) ||
    !uuid.test(data?.id) ||
    !body ||
    body.length > 500 ||
    reply.length > 254 ||
    (reply && !replyPattern.test(reply)) ||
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
    `INSERT INTO support_messages(id,topic,body,reply,bucket)
   SELECT ?,?,?,?,? WHERE (SELECT COUNT(*) FROM support_messages WHERE bucket=?)<5
   AND (SELECT COUNT(*) FROM support_messages WHERE created>unixepoch()-86400)<500
   ON CONFLICT(id) DO NOTHING RETURNING id`,
    data.id,
    data.topic,
    body,
    reply,
    bucket,
    bucket,
  );
  if (rows.length) return 201;
  const existing = await db(
    'SELECT id FROM support_messages WHERE id=? AND topic=? AND body=? AND reply=?',
    data.id,
    data.topic,
    body,
    reply,
  );
  return existing.length ? 200 : 429;
}

export async function inbox(env, page, action, id) {
  const db = await prepare(env);
  if (action !== 'inbox') {
    if (!uuid.test(id)) throw Error('Missing message ID');
    if (action === 'deleteMessage') await db('DELETE FROM support_messages WHERE id=?', id);
    else await db('UPDATE support_messages SET resolved=? WHERE id=?', action === 'resolve' ? 1 : 0, id);
  }
  const messages = await db(
    'SELECT id,topic,body,reply,created,resolved FROM support_messages ORDER BY resolved,created DESC,id LIMIT 16 OFFSET ?',
    page * 15,
  );
  const [counts] = await db(
    'SELECT COUNT(*) AS total,count(CASE WHEN resolved=0 THEN 1 END) AS open FROM support_messages',
  );
  return { messages: messages.slice(0, 15), page, next: messages.length > 15, ...counts };
}
