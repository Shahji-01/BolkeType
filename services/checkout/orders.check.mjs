import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac, randomUUID } from 'node:crypto';
import { ledger, provider } from './orders.mjs';

test('checkout requires test credentials outside simulation', () => {
  assert.throws(() => provider(false, {}));
  assert.throws(() =>
    provider(false, { RAZORPAY_KEY_ID: 'rzp_live_example', RAZORPAY_KEY_SECRET: 'fixture' }),
  );
});
test('whole INR amounts become paise, order creation and settlement are idempotent', async (t) => {
  const gw = provider(true);
  const db = ledger(':memory:', gw);
  t.after(() => db.close());
  const token = randomUUID();
  for (const n of [0, 1.1, 1000000, '71']) await assert.rejects(db.create(token, n));
  const order = await db.create(token, 1111);
  assert.equal(order.amount, 111100);
  assert.deepEqual(await db.create(token, 1111), order);
  await assert.rejects(db.create(token, 71));
  const callback = gw.simulate({ id: order.order, amount: 111100 });
  await assert.rejects(db.verify(token, { ...callback, razorpay_signature: '0'.repeat(64) }));
  await assert.rejects(db.verify(token, { ...callback, razorpay_order_id: 'order_other' }));
  assert.equal(db.status(token).state, 'open');
  for (let i = 0; i < 2; i++) assert.equal((await db.verify(token, callback)).state, 'verified');
  assert.equal(db.stop(token, 'cancelled').state, 'verified');
});
test('test API verifies captured payments and rejects mismatched records', async (t) => {
  const token = randomUUID();
  let payment = {
    id: 'pay_X',
    order_id: 'order_X',
    currency: 'INR',
    amount: 137500,
    status: 'captured',
    captured: true,
    amount_refunded: 0,
  };
  const gateway = provider(
    false,
    { RAZORPAY_KEY_ID: 'rzp_test_example', RAZORPAY_KEY_SECRET: 'fixture' },
    async (url, init) => {
      if (init.method === 'POST') {
        assert.equal(url, 'https://api.razorpay.com/v1/orders');
        assert.deepEqual(JSON.parse(init.body), { receipt: token, amount: 137500, currency: 'INR' });
        return { ok: true, json: async () => ({ id: 'order_X', currency: 'INR', amount: 137500 }) };
      }
      assert.equal(url, 'https://api.razorpay.com/v1/payments/pay_X');
      return { ok: true, json: async () => payment };
    },
  );
  const db = ledger(':memory:', gateway);
  t.after(() => db.close());
  await db.create(token, 1375);
  assert.throws(() => db.simulate(token));
  const callback = {
    razorpay_payment_id: 'pay_X',
    razorpay_order_id: 'order_X',
    razorpay_signature: createHmac('sha256', 'fixture').update('order_X|pay_X').digest('hex'),
  };
  const captured = payment;
  for (const mismatch of [{ amount: 100 }, { currency: 'USD' }, { order_id: 'order_Y' }, { id: 'pay_Y' }]) {
    payment = { ...captured, ...mismatch };
    await assert.rejects(db.verify(token, callback));
    assert.notEqual(db.status(token).state, 'verified');
  }
  payment = { ...captured, status: 'authorized', captured: false };
  assert.equal((await db.verify(token, callback)).state, 'checking');
  assert.equal(db.pending()[0].token, token);
  payment = captured;
  await db.reconcile(token);
  assert.equal(db.status(token).state, 'verified');
  assert.equal(db.pending().length, 0);
});
