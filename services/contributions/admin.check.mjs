import { Miniflare, Response, convertV4MiniflareOptions } from 'miniflare';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { generateKeyPair, exportJWK, SignJWT } from 'jose';

const origin = 'https://bolketype.shahji.dev';
const token = 'fixture'.repeat(8);
const issuer = 'https://token.actions.githubusercontent.com';
const payment = (id, amount = 100) => ({
  id: 'pay_' + id,
  currency: 'INR',
  amount,
  amount_refunded: 0,
  captured: true,
  status: 'captured',
  created_at: 1767225600,
  email: 'payer@example.org',
});

test('Private dashboard and scheduled recovery share D1 and honor revocation', async () => {
  const { privateKey, publicKey } = await generateKeyPair('RS256');
  const jwk = { ...(await exportJWK(publicKey)), kid: 'fixture', alg: 'RS256' };
  const payments = [
    payment('One'),
    payment('Two'),
    payment('Sponsor', 111100),
    { ...payment('Failed'), status: 'failed' },
    { ...payment('Other'), currency: 'USD' },
  ];
  const refunds = [];
  let failed = false;
  const mf = new Miniflare(
    convertV4MiniflareOptions({
      modules: true,
      scriptPath: '.local/cf-worker/index.js',
      compatibilityDate: '2026-01-01',
      d1Databases: ['DB'],
      bindings: {
        PAYMENT_ENV: 'production',
        RAZORPAY_KEY_ID: 'rzp_live_fixture',
        RAZORPAY_KEY_SECRET: 'fixture',
        BOLKE_ADMIN_TOKEN: token,
      },
      outboundService: async (request) => {
        if (request.url === issuer + '/.well-known/jwks') return Response.json({ keys: [jwk] });
        const url = new URL(request.url);
        assert.equal(url.origin, 'https://api.razorpay.com');
        assert.equal(request.method, 'GET');
        if (failed) return new Response(null, { status: 503 });
        if (url.pathname.startsWith('/v1/payments/pay_'))
          return Response.json(payments.find((x) => url.pathname.endsWith(x.id)));
        const skip = Number(url.searchParams.get('skip'));
        const items = (url.pathname === '/v1/payments' ? payments : refunds).slice(
          skip,
          skip + Number(url.searchParams.get('count')),
        );
        return Response.json({ entity: 'collection', items, count: items.length });
      },
    }),
  );
  try {
    const db = await mf.getD1Database('DB');
    for (const part of (await readFile('migrations/0001_contributions.sql', 'utf8'))
      .split(';')
      .filter((x) => x.trim()))
      await db.prepare(part).run();
    const admin = (action, fields = {}, auth = token) =>
      mf.dispatchFetch(origin + '/api/admin', {
        method: 'POST',
        headers: { Origin: origin, Authorization: 'Bearer ' + auth, 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ...fields }),
      });
    const schedule = async (repository_id = '1495907525') => {
      const jwt = await new SignJWT({
        repository_id,
        repository: 'Shahji-01/BolkeType',
        ref: 'refs/heads/main',
        workflow_ref: 'Shahji-01/BolkeType/.github/workflows/reconcile.yml@refs/heads/main',
        event_name: 'schedule',
      })
        .setProtectedHeader({ alg: 'RS256', kid: 'fixture' })
        .setIssuedAt()
        .setExpirationTime('5m')
        .setIssuer(issuer)
        .setAudience(origin + '/api/reconcile')
        .sign(privateKey);
      return mf.dispatchFetch('https://bolketype.pages.dev/api/reconcile', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + jwt },
      });
    };
    const shell = await (await mf.dispatchFetch(origin + '/api/admin')).text();
    assert.ok(shell.includes('function mount()'));
    assert.ok(!shell.includes('__name('));
    assert.ok(!shell.includes(token));
    assert.equal((await admin('report', {}, '')).status, 401);
    const feedback = {
      topic: 'Feedback',
      message: 'Test <name> & detail',
      reply: 'person@example.org',
      id: globalThis.crypto.randomUUID(),
    };
    const submit = (data, source = origin) =>
      mf.dispatchFetch(origin + '/api/feedback', {
        method: 'POST',
        headers: { Origin: source, 'Content-Type': 'application/json', 'CF-Connecting-IP': '192.0.2.1' },
        body: JSON.stringify(data),
      });
    assert.equal((await submit(feedback, 'https://example.org')).status, 403);
    assert.equal((await submit({ ...feedback, message: '  ' })).status, 400);
    assert.equal((await submit({ ...feedback, reply: 'bad' })).status, 400);
    assert.equal((await submit(feedback)).status, 201);
    assert.equal((await submit(feedback)).status, 200);
    assert.equal((await admin('inbox', {}, '')).status, 401);
    const received = await (await admin('inbox')).json();
    assert.equal(received.open, 1);
    assert.equal(received.messages[0].body, feedback.message);
    assert.equal((await (await admin('resolve', { id: feedback.id })).json()).open, 0);
    assert.equal((await (await admin('reopen', { id: feedback.id })).json()).open, 1);
    for (let i = 0; i < 4; i++)
      assert.equal((await submit({ ...feedback, id: globalThis.crypto.randomUUID() })).status, 201);
    assert.equal((await submit({ ...feedback, id: globalThis.crypto.randomUUID() })).status, 429);
    assert.equal((await (await admin('deleteMessage', { id: feedback.id })).json()).total, 4);
    assert.equal((await schedule('other')).status, 403);
    assert.equal((await schedule()).status, 204);
    assert.equal((await schedule()).status, 204);
    const report = async () => (await admin('report')).json();
    const initial = await report();
    assert.deepEqual(initial.summary, { captures: 3, total: 111300, sponsors: 0, blocked: 0, singles: 2 });
    assert.equal(JSON.stringify(initial).includes('payer@example.org'), false);
    assert.equal(JSON.stringify(initial).includes('pay_One'), false);
    assert.equal(initial.trend.at(-1).count, 3);
    assert.equal(
      initial.mix.reduce((sum, row) => sum + row.total, 0),
      111300,
    );
    const filtered = async (filters) => (await (await admin('report', { filters })).json()).matched;
    assert.equal(await filtered({ status: 'singles' }), 2);
    assert.equal(await filtered({ search: 'pay_Two' }), 1);
    assert.equal(await filtered({ search: '1.00' }), 2);
    assert.equal(await filtered({ search: "' OR 1=1" }), 0);
    const provider = await (await admin('provider')).json();
    assert.equal(provider.rows[0].state, 'Matched');
    assert.equal(provider.rows[3].state, 'Excluded');
    assert.equal(JSON.stringify(provider).includes('payer@example.org'), false);
    const details = {
      id: 'pay_Sponsor',
      name: 'Example',
      email: 'payer@example.org',
      rupees: 1111,
      consent: true,
      pageConfirmed: true,
    };
    assert.equal((await admin('approve', details)).status, 200);
    assert.equal((await report()).summary.sponsors, 1);
    assert.equal(await filtered({ search: 'exam', status: 'sponsors' }), 1);
    await admin('remove', { id: details.id });
    assert.equal((await report()).summary.sponsors, 0);
    await admin('approve', details);
    refunds.push({ payment_id: 'pay_Sponsor', currency: 'INR', status: 'processed' });
    assert.equal((await admin('sync')).status, 200);
    assert.equal((await schedule()).status, 204);
    assert.deepEqual((await report()).summary, {
      captures: 2,
      total: 200,
      sponsors: 0,
      blocked: 1,
      singles: 2,
    });
    failed = true;
    assert.equal((await schedule()).status, 503);
    failed = false;
    payments.push(...Array.from({ length: 18 }, (_, i) => payment('Extra' + i, 7100)));
    refunds.push(
      ...Array.from({ length: 10 }, () => ({
        payment_id: 'pay_Sponsor',
        currency: 'INR',
        status: 'processed',
      })),
    );
    for (const status of [202, 202, 204]) assert.equal((await schedule()).status, status);
    assert.equal((await report()).summary.captures, 20);
    assert.equal(await filtered({ status: 'blocked' }), 1);
    assert.equal((await (await admin('report', { page: 1 })).json()).rows.length, 1);
    assert.equal((await admin('verify', { id: 'pay_One', rupees: 1 })).status, 200);
    assert.equal((await report()).summary.singles, 2);
  } finally {
    await mf.dispose();
  }
});
