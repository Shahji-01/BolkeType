import { Miniflare, Response, convertV4MiniflareOptions } from 'miniflare';
import { createHmac } from 'node:crypto';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { binding } from './d1.mjs';
import { ledger } from './ledger.mjs';

test('Pages Worker verifies signed fixtures and manages the public wall in local D1', async () => {
  const payment = {
    id: 'pay_example',
    amount: 111100,
    email: 'person@example.org',
    currency: 'INR',
    status: 'captured',
    captured: true,
    amount_refunded: 0,
    created_at: 1767225600,
  };
  const secret = 'fixture-only';
  const mf = new Miniflare(
    convertV4MiniflareOptions({
      modules: true,
      scriptPath: '.local/cf-worker/index.js',
      compatibilityDate: '2026-01-01',
      d1Databases: ['DB'],
      bindings: {
        PAYMENT_ENV: 'production',
        RAZORPAY_ACCOUNT_ID: 'acc_example',
        RAZORPAY_KEY_ID: 'rzp_live_fixture',
        RAZORPAY_KEY_SECRET: 'fixture',
        RAZORPAY_WEBHOOK_SECRET: secret,
      },
      outboundService: async (request) => {
        assert.equal(request.url, 'https://api.razorpay.com/v1/payments/' + payment.id);
        return Response.json(payment);
      },
    }),
  );
  try {
    const db = await mf.getD1Database('DB');
    const sql = await readFile('migrations/0001_contributions.sql', 'utf8');
    for (const part of sql.split(';').filter((x) => x.trim())) await db.prepare(part).run();
    const store = ledger(binding(db), async () => payment);
    const send = async (event) => {
      const body = JSON.stringify({
        event,
        account_id: 'acc_example',
        payload: { payment: { entity: payment }, refund: { entity: { payment_id: payment.id } } },
      });
      return mf.dispatchFetch('https://example.org/api/razorpay', {
        method: 'POST',
        body,
        headers: { 'x-razorpay-signature': createHmac('sha256', secret).update(body).digest('hex') },
      });
    };
    const wall = async () => {
      const response = await mf.dispatchFetch('https://example.org/api/sponsors');
      assert.equal(response.status, 200);
      return response.json();
    };
    // A ₹1 custom contribution is a valid capture even though it earns no public credit.
    const sponsor = { id: payment.id, amount: payment.amount };
    Object.assign(payment, { id: 'pay_oneRupee', amount: 100 });
    for (let i = 0; i < 2; i++) assert.equal((await send('payment.captured')).status, 204);
    assert.equal(await store.status(payment.id), 'Verified capture in INR 1.00');
    assert.equal(
      await db.prepare('SELECT count(*) FROM contributions WHERE amount=100').first('count(*)'),
      1,
    );
    assert.deepEqual(await wall(), []);
    Object.assign(payment, sponsor);
    assert.equal((await send('payment.captured')).status, 204);
    assert.match(await store.status(payment.id), /1111/);
    assert.deepEqual(await wall(), []);
    const request = {
      id: payment.id,
      rupees: 1111,
      name: 'Byte Fan',
      consent: true,
      pageConfirmed: true,
      email: payment.email,
    };
    await store.approve(request);
    assert.deepEqual(await wall(), [{ name: 'Byte Fan', since: 2026 }]);
    await store.remove(payment.id);
    assert.deepEqual(await wall(), []);
    await store.approve(request);
    assert.equal((await send('refund.processed')).status, 204);
    assert.equal((await send('payment.captured')).status, 204);
    await assert.rejects(store.approve(request));
    assert.deepEqual(await wall(), []);
  } finally {
    await mf.dispose();
  }
});
