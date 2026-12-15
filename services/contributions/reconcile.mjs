import { binding } from './d1.mjs';
import { blockPayment, captured, collections, expire, insertCapture, key } from './ledger.mjs';

// A stable upper bound keeps new incoming payments from shifting offsets between runs.
// One page per stream per invocation leaves room under Workers Free limits.
const pageSize = 10;
const day = 86400;
const setup = `CREATE TABLE IF NOT EXISTS contribution_sync (
 source TEXT PRIMARY KEY, start_at INTEGER, end_at INTEGER, offset_n INTEGER NOT NULL DEFAULT 0,
 completed INTEGER, revision INTEGER NOT NULL DEFAULT 0
) STRICT`;
export async function progress(db) {
  await db(setup);
  return db('SELECT source,offset_n,completed,end_at FROM contribution_sync ORDER BY source');
}

export async function reconcile(env, list = collections(env), now = Math.floor(Date.now() / 1000)) {
  const db = binding(env.DB);
  await db(setup);
  await expire(db);
  await db("INSERT OR IGNORE INTO contribution_sync(source) VALUES('payments'),('refunds')");
  // Open both snapshots together. The shorter stream must stay finished until both drain.
  await db(
    `UPDATE contribution_sync SET end_at=?, start_at=max(?,min(?,coalesce(completed,?)-86400)),
    revision=revision+1 WHERE NOT EXISTS(SELECT 1 FROM contribution_sync WHERE end_at IS NOT NULL)`,
    now,
    now - 90 * day,
    now - 7 * day,
    now,
  );
  let more = false;
  for (const s of await db('SELECT * FROM contribution_sync WHERE end_at IS NOT NULL ORDER BY source')) {
    const { source, end_at: to, start_at: from } = s;
    const items = await list(source, { from, to, count: pageSize, skip: s.offset_n });
    const batch = [];
    const expected = new Map();
    for (const item of items) {
      if (source === 'refunds') {
        if (item.status === 'processed' && item.currency === 'INR') {
          batch.push(env.DB.prepare(blockPayment).bind(await key(item.payment_id)));
        }
        continue;
      }
      if (item.currency !== 'INR') continue;
      if (item.status === 'refunded' || item.amount_refunded > 0) {
        batch.push(env.DB.prepare(blockPayment).bind(await key(item.id)));
      } else if (captured(item, item.id, item.amount)) {
        const ref = await key(item.id);
        batch.push(env.DB.prepare(insertCapture).bind(ref, item.amount));
        expected.set(ref, item.amount);
      }
    }
    const next = items.length === pageSize;
    // If two jobs race, both sets of inserts are idempotent and only one advances.
    if (expected.size)
      batch.push(
        env.DB.prepare(
          'SELECT reference,amount,blocked FROM contributions WHERE reference IN (' +
            Array(expected.size).fill('?').join(',') +
            ')',
        ).bind(...expected.keys()),
      );
    batch.push(
      env.DB.prepare(
        `UPDATE contribution_sync SET start_at=?,end_at=?,offset_n=?,completed=?,revision=revision+1
       WHERE source=? AND revision=?`,
      ).bind(
        next ? from : null,
        next ? to : null,
        next ? s.offset_n + items.length : 0,
        next ? s.completed : to,
        source,
        s.revision,
      ),
    );
    const result = await env.DB.batch(batch);
    if (expected.size) {
      const rows = result.at(-2).results;
      if (
        rows.length !== expected.size ||
        rows.some((row) => !row.blocked && row.amount !== expected.get(row.reference))
      )
        throw Error('D1 capture confirmation failed');
    }
    more ||= next || !result.at(-1).meta.changes;
  }
  return { more };
}

export async function report(env, page = 0) {
  const db = binding(env.DB);
  const sync = await progress(db);
  const [summary] = await db(`SELECT COUNT(amount) AS captures,coalesce(sum(amount),0) AS total,
    count(alias) AS sponsors, coalesce(sum(blocked),0) AS blocked,
    count(CASE WHEN amount=100 THEN 1 END) AS singles FROM contributions WHERE expires IS NULL OR expires>unixepoch()`);
  const rows = await db(
    `SELECT substr(reference,1,10) AS ref, amount, blocked, alias, since,
      expires-7776000 AS recorded FROM contributions WHERE expires IS NULL OR expires>unixepoch()
      ORDER BY expires DESC,reference LIMIT 21 OFFSET ?`,
    page * 20,
  );
  return { summary, rows: rows.slice(0, 20), page, next: rows.length > 20, sync };
}
