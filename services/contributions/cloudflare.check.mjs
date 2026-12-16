import { Miniflare, Response, convertV4MiniflareOptions } from 'miniflare';
import { createHmac } from 'node:crypto';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { binding } from './d1.mjs';
import { ledger } from './ledger.mjs';
import { contributionEmail } from './contribution-mail.mjs';

test('Contribution notes use exact INR amounts, safe credit names and factual refund language', () => {
  for (const [paise, note] of [
    [7100, 'Coffee'],
    [29900, 'Pizza'],
    [49900, 'Dil se'],
    [1234, '₹12.34'],
  ]) {
    const mail = contributionEmail('thanks', paise);
    assert.ok(mail.textContent.includes(note));
    assert.ok(!mail.htmlContent.includes('/api/admin'));
  }
  assert.ok(contributionEmail('published', 111100, 'A & B').htmlContent.includes('A &amp; B'));
  assert.ok(contributionEmail('refund', 100).textContent.includes('original payment method'));
});

test('Signed captures, owner notifications, manual sponsor consent, publication and partial refunds', async () => {
  const secret = 'fixture',
    token = 'local'.repeat(10),
    origin = 'https://bolketype.shahji.dev';
  const p = {
    id: 'pay_Mail',
    currency: 'INR',
    amount: 111100,
    status: 'captured',
    captured: true,
    amount_refunded: 0,
    email: 'payer@example.org',
    created_at: Math.floor(Date.now() / 1000) - 100,
  };
  const deliveries = [];
  let rejectNext = false;
  const mf = new Miniflare(
    convertV4MiniflareOptions({
      modules: true,
      scriptPath: '.local/cf-worker/index.js',
      compatibilityDate: '2026-01-01',
      d1Databases: ['DB'],
      bindings: {
        PAYMENT_ENV: 'production',
        RAZORPAY_ACCOUNT_ID: 'acc_fixture',
        RAZORPAY_KEY_ID: 'rzp_live_fixture',
        RAZORPAY_KEY_SECRET: 'test',
        RAZORPAY_WEBHOOK_SECRET: secret,
        BOLKE_ADMIN_TOKEN: token,
        BREVO_API_KEY: 'fixture',
        SUPPORT_ALERT_FROM: 'support@example.org',
        SUPPORT_ALERT_EMAIL: 'owner@gmail.com',
      },
      outboundService: async (req) => {
        if (req.url === 'https://api.brevo.com/v3/smtp/email') {
          deliveries.push(await req.json());
          if (rejectNext) {
            rejectNext = false;
            return new Response(null, { status: 429 });
          }
          return Response.json({ messageId: 'accepted' }, { status: 201 });
        }
        assert.equal(req.url, 'https://api.razorpay.com/v1/payments/' + p.id);
        return Response.json(p);
      },
    }),
  );
  try {
    const db = await mf.getD1Database('DB');
    for (const sql of (await readFile('migrations/0001_contributions.sql', 'utf8'))
      .split(';')
      .filter((x) => x.trim()))
      await db.prepare(sql).run();
    const admin = async (action, extra = {}) =>
      mf.dispatchFetch(origin + '/api/admin', {
        method: 'POST',
        headers: { Origin: origin, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ...extra }),
      });
    const webhook = async (event, refund) => {
      const body = JSON.stringify({
        account_id: 'acc_fixture',
        event,
        payload: {
          payment: { entity: p },
          refund: { entity: refund },
          dispute: { entity: { payment_id: p.id } },
        },
      });
      const res = await mf.dispatchFetch(origin + '/api/razorpay', {
        method: 'POST',
        body,
        headers: { 'x-razorpay-signature': createHmac('sha256', secret).update(body).digest('hex') },
      });
      assert.equal(res.status, 204);
    };
    const settled = async (count) => {
      for (let i = 0; i < 80; i++) {
        if (
          (await db
            .prepare("SELECT count(*) n FROM contribution_mail WHERE outcome='accepted'")
            .first('n')) === count
        )
          return;
        await new Promise((resolve) => setTimeout(resolve, 25));
      }
      assert.fail(JSON.stringify(await (await admin('mailActivity')).json()));
    };
    await webhook('payment.captured');
    assert.equal((await admin('toggleMail', { enabled: true })).status, 400);
    const started = (await (await admin('toggleMail', { enabled: true, confirmed: true })).json()).started;
    await webhook('payment.captured');
    assert.equal(deliveries.length, 0);
    p.id = 'pay_New';
    p.created_at = started;
    await Promise.all([webhook('payment.captured'), webhook('payment.captured')]);
    await settled(2);
    assert.equal(deliveries.length, 2);
    const sponsor = deliveries.find((d) => d.to[0].email === p.email);
    assert.match(sponsor.textContent, /₹1,111/);
    assert.match(sponsor.textContent, /stay private/);
    assert.ok(!sponsor.htmlContent.includes('/api/admin'));
    assert.equal(deliveries.filter((d) => d.to[0].email === 'owner@gmail.com').length, 1);
    assert.equal(await db.prepare('SELECT count(alias) n FROM contributions').first('n'), 0);
    const approval = {
      id: p.id,
      rupees: 1111,
      name: 'Team Byte',
      email: p.email,
      pageConfirmed: true,
      consent: true,
    };
    assert.notEqual((await admin('approve', { ...approval, consent: false })).status, 200);
    assert.equal((await admin('approve', approval)).status, 200);
    await settled(3);
    assert.equal((await admin('approve', approval)).status, 200);
    assert.match(deliveries[2].textContent, /Team Byte/);
    const refund = {
      payment_id: p.id,
      id: 'rfnd_First',
      currency: 'INR',
      amount: 7100,
      status: 'processed',
      created_at: started,
    };
    p.amount_refunded = refund.amount;
    await webhook('refund.processed', refund);
    await settled(4);
    await webhook('refund.processed', refund);
    assert.match(deliveries[3].textContent, /₹71/);
    p.amount_refunded += 100;
    await webhook('refund.processed', { ...refund, amount: 100, id: 'rfnd_Second' });
    await settled(5);
    await webhook('payment.dispute.created');
    await admin('processMail');
    assert.equal(deliveries.length, 5);
    assert.equal(await db.prepare('SELECT count(alias) n FROM contributions').first('n'), 0);
    assert.equal(await db.prepare('SELECT count(payload) n FROM contribution_mail').first('n'), 0);
    assert.equal(new Set(deliveries.map((d) => d.headers.idempotencyKey)).size, 5);
    Object.assign(p, { id: 'pay_Defer', amount: 29900, amount_refunded: 0 });
    await db
      .prepare(
        `INSERT INTO brevo_alerts(id,attempted,state)
      WITH RECURSIVE n(i) AS (VALUES(1) UNION ALL SELECT i+1 FROM n WHERE i<295)
      SELECT 'limit-'||i,unixepoch(),'accepted' FROM n`,
      )
      .run();
    await webhook('payment.captured');
    await admin('processMail');
    assert.equal(deliveries.length, 5);
    await db.prepare("DELETE FROM brevo_alerts WHERE id LIKE 'limit-%'").run();
    rejectNext = true;
    await admin('processMail');
    assert.equal(deliveries.length, 6);
    await db.prepare("UPDATE brevo_alerts SET attempted=unixepoch()-301 WHERE state='queued'").run();
    await admin('processMail');
    await settled(7);
    assert.equal(deliveries.length, 8);
    assert.deepEqual(deliveries[5], deliveries[6]);
    assert.ok(deliveries[6].textContent.includes('Pizza'));
    assert.equal((await admin('toggleMail', { enabled: false, confirmed: true })).status, 200);
  } finally {
    await mf.dispose();
  }
});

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
