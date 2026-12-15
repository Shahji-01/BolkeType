import assert from 'node:assert/strict';
import test from 'node:test';
import { createHmac } from 'node:crypto';
import { ledger, listings, expire, razorpay, webhook } from './ledger.mjs';
import { onRequest } from '../../functions/api/razorpay.js';
import { operator } from './d1.mjs';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
const { Request, Response } = globalThis;
const env = { RAZORPAY_WEBHOOK_SECRET: 'example', RAZORPAY_ACCOUNT_ID: 'acc_example' };
const payer = {
  id: 'pay_example',
  email: 'example@example.com',
  amount: 111100,
  created_at: 1767225600,
  captured: true,
  status: 'captured',
  amount_refunded: 0,
  currency: 'INR',
};
const approval = {
  id: payer.id,
  email: payer.email,
  consent: true,
  pageConfirmed: true,
  name: 'Byte Fan',
  rupees: 1111,
};
function fixture(payment = payer) {
  const sql = new DatabaseSync(':memory:');
  sql.exec(readFileSync('migrations/0001_contributions.sql', 'utf8'));
  const db = async (query, ...params) =>
    sql
      .prepare(query)
      .all(...params)
      .map((row) => ({ ...row }));
  return {
    db,
    store: ledger(db, async () => payment),
    count: () => sql.prepare('SELECT count(*) AS total FROM contributions').get().total,
  };
}
function event(type = 'payment.captured', account = env.RAZORPAY_ACCOUNT_ID) {
  const body = JSON.stringify({
    event: type,
    account_id: account,
    payload: {
      payment: { entity: payer },
      refund: { entity: { payment_id: payer.id } },
      dispute: { entity: { payment_id: payer.id } },
    },
  });
  return new Request('https://example.org/api/razorpay', {
    method: 'POST',
    body,
    headers: {
      'x-razorpay-signature': createHmac('sha256', env.RAZORPAY_WEBHOOK_SECRET).update(body).digest('hex'),
    },
  });
}
test('Authenticated captures never publish a name without review. Replays and removals are idempotent', async () => {
  const { db, store, count } = fixture();
  for (let i = 0; i < 2; i++) assert.equal(await webhook(event(), env, store), 204);
  assert.equal(count(), 1);
  assert.deepEqual(await listings(db), []);
  await store.approve(approval);
  await store.approve(approval);
  assert.deepEqual(await listings(db), [{ name: 'Byte Fan', since: 2026 }]);
  await store.remove(payer.id);
  await webhook(event(), env, store);
  assert.deepEqual(await listings(db), []);
});
test('Refunds and disputes unlist sponsors even when events arrive out of order', async () => {
  for (const type of ['refund.processed', 'payment.dispute.created', 'payment.dispute.lost']) {
    const { store, db } = fixture();
    await store.approve(approval);
    await webhook(event(type), env, store);
    await webhook(event(), env, store);
    await assert.rejects(store.approve(approval));
    assert.deepEqual(await listings(db), []);
  }
});
test('Approval requires payer match, capture, INR, minimum, valid alias and explicit permission', async () => {
  const { store } = fixture();
  for (const delta of [
    { name: '' },
    { email: 'other@example.com' },
    { consent: false },
    { pageConfirmed: false },
    { rupees: 1200 },
  ])
    await assert.rejects(store.approve({ ...approval, ...delta }));
  for (const delta of [
    { amount_refunded: 1 },
    { captured: false },
    { currency: 'USD' },
    { id: 'pay_other' },
    { status: 'authorized' },
  ])
    await assert.rejects(fixture({ ...payer, ...delta }).store.approve(approval));
  await assert.rejects(fixture({ ...payer, amount: 7100 }).store.approve({ ...approval, rupees: 71 }));
});
test('Dashboard merchant IDs match only the corresponding signed acc_ account', async () => {
  const { store, count } = fixture();
  const bare = { ...env, RAZORPAY_ACCOUNT_ID: ' example ' };
  for (const account of ['acc_other', 'acc_Example', 'example', 'acc_acc_example']) {
    assert.equal(await webhook(event('payment.captured', account), bare, store), 403);
  }
  assert.equal(count(), 0);
  assert.equal(await webhook(event(), bare, store), 204);
  assert.equal(await webhook(event(), env, store), 204);
  assert.equal(count(), 1);
});

test('Webhook requires signature, merchant and independent confirmation', async () => {
  const { store, count } = fixture();
  assert.equal(await webhook(event(), { ...env, RAZORPAY_WEBHOOK_SECRET: 'different' }, store), 401);
  assert.equal(await webhook(event('payment.captured', 'acc_other'), env, store), 403);
  await assert.rejects(webhook(event(), env, fixture({ ...payer, amount: 123 }).store));
  assert.equal(count(), 0);
  assert.equal((await onRequest({ request: event(), env: {} })).status, 404);
});
test('Server adapters use the configured service and return public listing fields only', async () => {
  const get = razorpay(
    { RAZORPAY_KEY_ID: 'rzp_live_fixture', RAZORPAY_KEY_SECRET: 'fixture' },
    async (url) => {
      assert.equal(url, 'https://api.razorpay.com/v1/payments/pay_example');
      return Response.json(payer);
    },
  );
  assert.deepEqual(await get(payer.id), payer);
  const db = operator(
    {
      CLOUDFLARE_ACCOUNT_ID: '1'.repeat(32),
      CLOUDFLARE_D1_ID: '2'.repeat(36),
      CLOUDFLARE_API_TOKEN: 'fixture',
    },
    async (_, options) => {
      assert.match(JSON.parse(options.body).sql, /SELECT alias AS name,since/);
      return Response.json({ success: true, result: [{ results: [{ name: 'A', since: 2026 }] }] });
    },
  );
  assert.deepEqual(await listings(db), [{ name: 'A', since: 2026 }]);
});
test('Expiry clears amounts, retains consented aliases and discards old captures', async () => {
  const { db, store, count } = fixture();
  await store.approve(approval);
  await db('UPDATE contributions SET expires=1');
  await expire(db);
  assert.match(await store.status(payer.id), /No active/);
  assert.equal((await listings(db)).length, 1);
  await store.remove(payer.id);
  assert.equal(count(), 0);
  await store.verify(payer.id, payer.amount);
  await db('UPDATE contributions SET expires=1');
  await expire(db);
  assert.equal(count(), 0);
});
