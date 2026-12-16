import { binding } from './d1.mjs';
import { blockPayment, captured, collections, expire, insertCapture, key } from './ledger.mjs';
import { enabledSince, jobs, enqueueSQL } from './contribution-mail.mjs';

// A stable upper bound keeps new incoming payments from shifting offsets between runs.
// One page per stream per invocation leaves room under Workers Free limits.
const pageSize = 10;
const day = 86400;
export async function scheduler(db) {
  await db(`CREATE TABLE IF NOT EXISTS sync_clock (
    trigger TEXT PRIMARY KEY, completed INTEGER NOT NULL
  ) STRICT`);
  return db('SELECT trigger,completed FROM sync_clock');
}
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
  const started = await enabledSince(db);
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
    // One extra statement per stream. Queue events and advance the cursor atomically.
    if (started) {
      const rows = (
        await Promise.all(
          items.map((item) => jobs(env, started, source === 'refunds' ? 'refund' : 'capture', item)),
        )
      ).flat();
      if (rows.length) batch.push(env.DB.prepare(enqueueSQL).bind(JSON.stringify(rows), started));
    }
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

export async function report(env, page = 0, filters = {}) {
  const db = binding(env.DB);
  const sync = await progress(db);
  const active = '(expires IS NULL OR expires>unixepoch())';
  const istDay = 'CAST((expires-7776000+19800)/86400 AS INTEGER)';
  const today = Math.floor((Date.now() / 1000 + 19800) / 86400);
  const days = [7, 30, 90].includes(filters.days) ? filters.days : 30;
  const trend = await db(
    `SELECT ${istDay} AS day, sum(amount) AS total,count(*) AS count
    FROM contributions WHERE amount IS NOT NULL AND expires>unixepoch() AND ${istDay}>=? GROUP BY 1 ORDER BY 1`,
    today - days + 1,
  );
  const mix = await db(
    `SELECT CASE WHEN amount IN(7100,29900,49900,111100) THEN amount ELSE 0 END AS tier,
    sum(amount) AS total,count(*) AS count FROM contributions WHERE amount IS NOT NULL AND expires>unixepoch()
    AND ${istDay}>=? GROUP BY 1 ORDER BY 2 DESC`,
    today - days + 1,
  );
  const [summary] = await db(`SELECT COUNT(amount) AS captures,coalesce(sum(amount),0) AS total,
    count(alias) AS sponsors, coalesce(sum(blocked),0) AS blocked,
    count(CASE WHEN amount=100 THEN 1 END) AS singles FROM contributions WHERE expires IS NULL OR expires>unixepoch()`);
  const conditions = [active],
    params = [];
  const status = new Map([
    ['verified', 'amount IS NOT NULL'],
    ['blocked', 'blocked=1'],
    ['sponsors', 'alias IS NOT NULL'],
    ['singles', 'amount=100'],
    ['eligible', 'amount>=111100 AND alias IS NULL'],
  ]);
  if (status.has(filters.status)) conditions.push(status.get(filters.status));
  const search = String(filters.search || '')
    .trim()
    .slice(0, 80);
  if (search) {
    if (/^pay_[A-Za-z0-9]{1,64}$/.test(search)) {
      conditions.push('reference=?');
      params.push(await key(search));
    } else if (/^\d{1,10}(\.\d{1,2})?$/.test(search)) {
      conditions.push('amount=?');
      params.push(Math.round(Number(search) * 100));
    } else {
      conditions.push('(instr(reference,lower(?))=1 OR instr(lower(alias),lower(?))>0)');
      params.push(search, search);
    }
  }
  if (filters.period === true) {
    conditions.push(istDay + '>=?');
    params.push(today - days + 1);
  }
  const where = conditions.join(' AND ');
  const [{ matched }] = await db('SELECT count(*) AS matched FROM contributions WHERE ' + where, ...params);
  const order = filters.sort === 'amount' ? 'amount DESC,expires DESC' : 'expires DESC';
  const rows = await db(
    `SELECT substr(reference,1,12) AS ref, amount, blocked, alias, since,
    expires-7776000 AS recorded FROM contributions WHERE ${where}
    ORDER BY ${order},reference LIMIT 20 OFFSET ?`,
    ...params,
    page * 20,
  );
  const clock = await scheduler(db);
  return {
    summary,
    rows,
    page,
    matched,
    next: (page + 1) * 20 < matched,
    sync,
    trend,
    mix,
    today,
    days,
    clock,
  };
}

// On-demand provider view. Never persist the original IDs or payer contact fields.
export async function providerPage(env, page, until) {
  const now = Math.floor(Date.now() / 1000);
  const to = Number.isSafeInteger(until) && until <= now && until >= now - 86400 ? until : now;
  const items = await collections(env)('payments', { from: to - 90 * 86400, to, count: 11, skip: page * 10 });
  const list = items.slice(0, 10);
  const hashes = await Promise.all(list.map((p) => key(p.id)));
  const records = hashes.length
    ? await binding(env.DB)(
        'SELECT reference,amount,blocked,alias FROM contributions WHERE reference IN (' +
          hashes.map(() => '?').join(',') +
          ')',
        ...hashes,
      )
    : [];
  const rows = list.map((p, i) => {
    const match = records.find((r) => r.reference === hashes[i]);
    const verified = p.currency === 'INR' && captured(p, p.id, p.amount);
    const state = match?.blocked
      ? 'Blocked'
      : verified
        ? match?.amount === p.amount
          ? 'Matched'
          : 'Needs review'
        : 'Excluded';
    return {
      id: p.id,
      ref: hashes[i].slice(0, 12),
      recorded: p.created_at,
      amount: p.amount,
      currency: p.currency,
      method: p.method,
      status: p.status,
      fee: p.fee,
      refunded: p.amount_refunded,
      state,
      alias: match?.alias,
      verified,
    };
  });
  return { rows, next: items.length > 10, page, until: to };
}
