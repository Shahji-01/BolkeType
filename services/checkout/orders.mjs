import { createHmac, timingSafeEqual, randomUUID, randomBytes } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

const signature = (secret, order, payment) =>
  createHmac('sha256', secret)
    .update(order + '|' + payment)
    .digest();

export function provider(simulated, env = process.env, request = fetch) {
  if (simulated) {
    const secret = randomBytes(32);
    const payments = new Map();
    return {
      key: 'simulation',
      secret,
      create: async (body) => ({ ...body, id: 'order_' + randomUUID().replaceAll('-', '') }),
      async fetchPayment(id) {
        return payments.get(id);
      },
      simulate(order) {
        const id = 'pay_' + randomUUID().replaceAll('-', '');
        const payment = {
          id,
          order_id: order.id,
          amount: order.amount,
          currency: 'INR',
          captured: true,
          status: 'captured',
        };
        payments.set(id, payment);
        return {
          razorpay_payment_id: id,
          razorpay_order_id: order.id,
          razorpay_signature: signature(secret, order.id, id).toString('hex'),
        };
      },
    };
  }
  const key = env.RAZORPAY_KEY_ID,
    secret = env.RAZORPAY_KEY_SECRET;
  if (!/^rzp_test_[a-zA-Z0-9]+$/.test(key || '') || !secret)
    throw Error('Set Razorpay Test Mode credentials in .local/razorpay.env. Live mode is disabled.');
  async function api(path, body) {
    const result = await request('https://api.razorpay.com/v1/' + path, {
      method: body ? 'POST' : 'GET',
      redirect: 'error',
      signal: AbortSignal.timeout(12000),
      headers: {
        authorization: 'Basic ' + Buffer.from(key + ':' + secret).toString('base64'),
        'content-type': 'application/json',
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!result.ok) throw Error('Razorpay request failed');
    return result.json();
  }
  return { key, secret, create: (body) => api('orders', body), fetchPayment: (id) => api('payments/' + id) };
}

export function ledger(file, gateway) {
  const db = new DatabaseSync(file);
  db.exec(
    `CREATE TABLE IF NOT EXISTS orders(token TEXT PRIMARY KEY,id TEXT UNIQUE,amount INTEGER NOT NULL,created INTEGER NOT NULL,state TEXT NOT NULL,payment TEXT UNIQUE)`,
  );
  const get = (token) => db.prepare('SELECT * FROM orders WHERE token=?').get(token);
  const update = (token, state) =>
    db
      .prepare("UPDATE orders SET state=? WHERE token=? AND state NOT IN ('verified','checking')")
      .run(state, token);
  const details = (row) => ({
    state: row.state,
    amount: row.amount,
    order: row.id,
    key: gateway.key,
    simulated: !!gateway.simulate,
  });
  async function create(token, amount) {
    if (!Number.isSafeInteger(amount) || amount < 1 || amount > 999999) throw Error('Invalid amount');
    const total = amount * 100;
    const previous = get(token);
    if (previous) {
      if (previous.amount !== total || !previous.id) throw Error('Invalid order');
      return details(previous);
    }
    db.prepare("INSERT INTO orders(token,amount,created,state) VALUES(?,?,?,'creating')").run(
      token,
      total,
      Date.now(),
    );
    try {
      const order = await gateway.create({ amount: total, currency: 'INR', receipt: token });
      if (!/^order_[A-Za-z0-9]+$/.test(order.id) || order.amount !== total || order.currency !== 'INR')
        throw Error('Unexpected order');
      db.prepare("UPDATE orders SET id=?,state='open' WHERE token=?").run(order.id, token);
      return details(get(token));
    } catch (e) {
      db.prepare("DELETE FROM orders WHERE token=? AND state='creating'").run(token);
      throw e;
    }
  }
  async function reconcile(token) {
    const row = get(token);
    if (row?.state !== 'checking') return;
    const p = await gateway.fetchPayment(row.payment);
    if (
      !p ||
      p.id !== row.payment ||
      p.order_id !== row.id ||
      p.amount !== row.amount ||
      p.currency !== 'INR'
    )
      throw Error('Payment mismatch');
    if (p.status === 'captured' && p.captured === true && !p.amount_refunded)
      db.prepare("UPDATE orders SET state='verified' WHERE token=? AND payment=? AND state='checking'").run(
        token,
        p.id,
      );
    else if (['failed', 'refunded'].includes(p.status) || p.amount_refunded)
      db.prepare("UPDATE orders SET state='failed' WHERE token=? AND state='checking'").run(token);
  }
  async function verify(token, result) {
    const row = get(token);
    const { razorpay_payment_id: id, razorpay_order_id: order, razorpay_signature: sig } = result;
    if (
      !row?.id ||
      order !== row.id ||
      !/^pay_[a-zA-Z0-9]+$/.test(id) ||
      !/^[a-f0-9]{64}$/i.test(sig) ||
      !timingSafeEqual(signature(gateway.secret, row.id, id), Buffer.from(sig, 'hex'))
    )
      throw Error('Invalid confirmation');
    if (row.payment && row.payment !== id) throw Error('Different payment');
    if (row.state !== 'verified') {
      db.prepare("UPDATE orders SET state='checking',payment=? WHERE token=?").run(id, token);
      await reconcile(token);
    }
    return details(get(token));
  }
  return {
    create,
    verify,
    reconcile,
    pending: () =>
      db.prepare("SELECT token FROM orders WHERE state='checking' AND created>?").all(Date.now() - 86400000),
    status: (token) => (get(token) ? details(get(token)) : { state: 'waiting' }),
    stop(token, state) {
      if (!['failed', 'cancelled'].includes(state)) throw Error('Invalid outcome');
      update(token, state);
      return details(get(token));
    },
    simulate(token) {
      const order = get(token);
      if (!gateway.simulate || order?.state !== 'open') throw Error('Unavailable');
      return verify(token, gateway.simulate(order));
    },
    close: () => db.close(),
  };
}
