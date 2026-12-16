import { Miniflare, Response, convertV4MiniflareOptions } from 'miniflare';
import { build } from 'esbuild';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { generateKeyPair, exportJWK, SignJWT } from 'jose';
import { customerEmail } from './support-email.mjs';

test('Public email templates keep owner controls private and escape editable text', () => {
  for (const kind of ['reply', 'thanks', 'consent', 'published', 'refund']) {
    const mail = customerEmail({ kind, name: '<Sia>', body: 'A & B\n<test>' });
    assert.ok(mail.htmlContent.includes('&lt;Sia&gt;'));
    assert.ok(mail.htmlContent.includes('A &amp; B<br>&lt;test&gt;'));
    assert.ok(mail.textContent.includes('A & B\n<test>'));
    assert.ok(!JSON.stringify(mail).includes('/api/admin'));
  }
});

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
  const alerts = [];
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
        BREVO_API_KEY: 'brevo_fixture',
        SUPPORT_ALERT_FROM: 'support@example.org',
        SUPPORT_ALERT_EMAIL: 'fixture@gmail.com',
      },
      outboundService: async (request) => {
        if (request.url === 'https://api.brevo.com/v3/smtp/email') {
          assert.equal(request.method, 'POST');
          assert.equal(request.headers.get('api-key'), 'brevo_fixture');
          alerts.push({ body: await request.json() });
          return alerts.length === 1
            ? new Response(null, { status: 503 })
            : Response.json({ messageId: 'fixture' }, { status: 201 });
        }
        if (request.url.startsWith('https://api.github.com/'))
          return Response.json([
            { tag_name: 'v0.15.0', assets: [{ name: 'BolKe-Type-Setup-0.15.0.exe', download_count: 42 }] },
          ]);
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
    const metric = (body, from = origin) =>
      mf.dispatchFetch(origin + '/api/metrics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(from ? { Origin: from } : {}) },
        body: JSON.stringify(body),
      });
    const idMetric = '481996be-bcd7-46c0-b0bb-a83eb61ed807';
    assert.equal((await metric({ kind: 'download', label: 'google' })).status, 200);
    assert.equal((await metric({ kind: 'download', label: 'secret' })).status, 400);
    assert.equal((await metric({ kind: 'download', label: 'x' }, 'https://example.org')).status, 403);
    for (const label of ['0.15.0', '0.16.0'])
      assert.equal((await metric({ kind: 'usage', label, id: idMetric, first: true }, null)).status, 200);
    await admin('idea', { title: 'Keyboard navigation', status: 'Open' });
    for (let i = 0; i < 2; i++)
      assert.equal((await metric({ kind: 'vote', label: 1, id: idMetric })).status, 200);
    const stats = await (await admin('insights')).json();
    assert.equal(stats.versions[0].version, '0.16.0');
    assert.equal(stats.usage[0].installs, 1);
    assert.equal(stats.activity.active, 1);
    assert.equal(stats.ideas[0].votes, 1);
    assert.equal(stats.releases[0].total, 42);
    assert.equal(stats.daily[0].clicks, 1);
    assert.ok(!JSON.stringify(stats).includes(idMetric));
    const schedule = async (repository_id = '1495907525', task = 'sync', event_name = 'schedule') => {
      const jwt = await new SignJWT({
        repository_id,
        repository: 'Shahji-01/BolkeType',
        ref: 'refs/heads/main',
        workflow_ref: 'Shahji-01/BolkeType/.github/workflows/reconcile.yml@refs/heads/main',
        event_name,
      })
        .setProtectedHeader({ alg: 'RS256', kid: 'fixture' })
        .setIssuedAt()
        .setExpirationTime('5m')
        .setIssuer(issuer)
        .setAudience(origin + '/api/reconcile')
        .sign(privateKey);
      return mf.dispatchFetch('https://bolketype.pages.dev/api/reconcile', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + jwt, 'X-Bolke-Task': task },
      });
    };
    const shell = await (await mf.dispatchFetch(origin + '/api/admin')).text();
    assert.ok(shell.includes('function mount()'));
    assert.ok(!shell.includes('__name('));
    assert.ok(!shell.includes(token));
    assert.equal((await admin('report', {}, '')).status, 401);
    const feedback = {
      topic: 'Feedback',
      name: 'सिया Shah',
      message: 'Test <name> & detail\nSecond line',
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
    assert.equal((await submit({ ...feedback, reply: '' })).status, 400);
    assert.equal(
      (await submit({ ...feedback, reply: 'visitor@example.org\r\nBcc:other@example.org' })).status,
      400,
    );
    assert.equal((await submit({ ...feedback, name: 'a\nb' })).status, 400);
    await db
      .prepare(
        'CREATE TABLE support_messages(id TEXT PRIMARY KEY,topic TEXT,body TEXT,reply TEXT,created INTEGER DEFAULT(unixepoch()),resolved INTEGER DEFAULT 0,bucket TEXT) STRICT',
      )
      .run();
    const saved = await submit(feedback);
    assert.equal(saved.status, 201);
    const waitForAlert = async (status) => {
      for (let i = 0; i < 50; i++) {
        if ((await (await admin('inbox')).json()).messages[0].alert === status && alerts.length) return;
        await new Promise((resolve) => setTimeout(resolve, 40));
      }
      assert.fail('Expected email alert status ' + status);
    };
    await waitForAlert('Pending');
    assert.equal((await submit(feedback)).status, 200);
    assert.equal(alerts.length, 1);
    assert.deepEqual(alerts[0].body.to, [{ email: 'fixture@gmail.com' }]);
    assert.deepEqual(alerts[0].body.replyTo, { email: feedback.reply });
    assert.deepEqual(alerts[0].body.sender, { name: 'BolKe Type', email: 'support@example.org' });
    assert.equal(alerts[0].body.headers.idempotencyKey, feedback.id);
    assert.ok(alerts[0].body.textContent.includes(feedback.message));
    assert.ok(alerts[0].body.textContent.includes(feedback.name));
    assert.ok(alerts[0].body.htmlContent.includes('Test &lt;name&gt; &amp; detail<br>Second line'));
    assert.ok(alerts[0].body.htmlContent.includes(' IST'));
    assert.equal((await (await admin('inbox')).json()).messages[0].alert, 'Pending');
    await db.prepare('UPDATE brevo_alerts SET attempted=unixepoch()-360').run();
    const retry = await schedule();
    assert.equal(retry.status, 204);
    await waitForAlert('Accepted by Brevo');
    assert.equal(alerts.length, 2);
    assert.deepEqual(alerts[0], alerts[1]);
    assert.equal((await admin('inbox', {}, '')).status, 401);
    const received = await (await admin('inbox')).json();
    assert.equal(received.open, 1);
    assert.equal(received.messages[0].alert, 'Accepted by Brevo');
    assert.equal(received.messages[0].body, feedback.message);
    assert.equal(received.messages[0].name, feedback.name);
    assert.equal(received.messages[0].reply, feedback.reply);
    assert.equal((await (await admin('resolve', { id: feedback.id })).json()).open, 0);
    const reopened = await (await admin('reopen', { id: feedback.id })).json();
    assert.equal(reopened.open, 1);
    assert.deepEqual(
      reopened.messages[0].history.map((e) => e.status),
      ['Reopened', 'Resolved'],
    );
    // One accepted message plus 299 other reservations exhausts the rolling free budget.
    await db
      .prepare(
        `INSERT INTO brevo_alerts(id,attempted,state)
      WITH RECURSIVE n(i) AS (VALUES(1) UNION ALL SELECT i+1 FROM n WHERE i<299)
      SELECT 'quota-'||i,unixepoch(),'accepted' FROM n`,
      )
      .run();
    const deferredId = globalThis.crypto.randomUUID();
    assert.equal((await submit({ ...feedback, id: deferredId })).status, 201);
    const alertState = async () =>
      db.prepare('SELECT state,attempted FROM brevo_alerts WHERE id=?').bind(deferredId).first();
    for (let i = 0; i < 50 && !(await alertState()); i++)
      await new Promise((resolve) => setTimeout(resolve, 20));
    assert.equal((await schedule()).status, 204);
    assert.deepEqual(await alertState(), { state: 'queued', attempted: null });
    assert.equal(alerts.length, 2);
    await db.prepare("DELETE FROM brevo_alerts WHERE id LIKE 'quota-%'").run();
    assert.equal((await schedule()).status, 204);
    for (let i = 0; i < 50 && (await alertState()).state !== 'accepted'; i++)
      await new Promise((resolve) => setTimeout(resolve, 20));
    assert.equal((await alertState()).state, 'accepted');
    assert.equal(alerts.length, 3);
    for (let i = 0; i < 3; i++)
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
    const draft = {
      id: globalThis.crypto.randomUUID(),
      kind: 'consent',
      name: 'Asha',
      to: 'asha@example.org',
      body: 'Hello <script> {{ contact }}',
    };
    assert.equal((await admin('sendEmail', draft, '')).status, 401);
    assert.equal((await admin('sendEmail', draft)).status, 400);
    assert.equal((await admin('reviewEmail', draft)).status, 200);
    assert.equal(
      alerts.some((a) => a.body.to[0].email === draft.to),
      false,
    );
    assert.equal((await admin('sendEmail', { ...draft, confirmed: true })).status, 200);
    assert.equal((await admin('sendEmail', { ...draft, confirmed: true })).status, 400);
    const sent = alerts.filter((a) => a.body.to[0].email === draft.to);
    assert.equal(sent.length, 1);
    assert.equal(sent[0].body.replyTo.email, 'support@example.org');
    assert.ok(sent[0].body.htmlContent.includes('Hello &lt;script&gt;'));
    assert.ok(!sent[0].body.htmlContent.includes('/api/admin'));
    const activation = await (await admin('toggleMail', { enabled: true, confirmed: true })).json();
    const recent = { ...payment('Recent', 100), created_at: activation.started };
    payments.splice(
      0,
      payments.length,
      recent,
      { ...payment('Missing'), created_at: activation.started, email: null },
      payment('Historical'),
    );
    refunds.length = 0;
    assert.equal((await schedule()).status, 204);
    const queue = await db.prepare('SELECT * FROM contribution_mail').all();
    assert.equal(queue.results.length, 4);
    assert.ok(!JSON.stringify(queue.results).includes('pay_Recent'));
    assert.ok(!JSON.stringify(queue.results).includes(recent.email));
    assert.equal((await schedule('other', 'mail')).status, 403);
    const process = () => schedule(undefined, 'mail');
    assert.equal((await process()).status, 202);
    assert.equal((await process()).status, 204);
    const log = await (await admin('mailActivity')).json();
    assert.equal(log.rows.filter((r) => r.state === 'missing email').length, 1);
    assert.equal(log.rows.filter((r) => r.state === 'accepted').length, 3);
    assert.equal(alerts.filter((a) => a.body.to[0].email === recent.email).length, 1);
    const trace = await (await admin('trace', { id: recent.id })).json();
    assert.equal(trace.amount, 100);
    assert.equal(trace.ledger, 'Matched');
    assert.equal(trace.rows.filter((r) => r.state === 'accepted').length, 2);
    assert.ok(!JSON.stringify(trace).includes(recent.email));
    recent.amount_refunded = 100;
    refunds.push({
      payment_id: recent.id,
      id: 'rfnd_Backup',
      amount: 100,
      currency: 'INR',
      status: 'processed',
      created_at: activation.started,
    });
    for (let i = 0; i < 2; i++) {
      assert.equal((await schedule()).status, 204);
      assert.equal((await process()).status, 204);
    }
    assert.equal(alerts.filter((a) => a.body.subject.includes('refund was processed')).length, 1);
    await db.prepare('DELETE FROM sync_clock').run();
    assert.equal((await schedule(undefined, 'hourly', 'push')).status, 204);
    assert.equal((await schedule(undefined, 'hourly')).status, 204);
    assert.equal((await schedule(undefined, 'hourly')).status, 208);
    assert.equal((await schedule(undefined, 'hourly', 'workflow_dispatch')).status, 204);
    assert.equal((await report()).clock.length, 3);
    await db.prepare('UPDATE sync_clock SET completed=unixepoch()-3600').run();
    assert.equal((await schedule(undefined, 'hourly')).status, 204);
  } finally {
    await mf.dispose();
  }
});

test('Cloudflare fallback reconciles a missed hour and leaves completed hours alone', async () => {
  const bundle = await build({
    entryPoints: ['services/contributions/fallback.mjs'],
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'browser',
  });
  let calls = 0;
  const mf = new Miniflare(
    convertV4MiniflareOptions({
      modules: true,
      script: bundle.outputFiles[0].text,
      compatibilityDate: '2026-01-01',
      d1Databases: ['DB'],
      bindings: {
        PAYMENT_ENV: 'production',
        RAZORPAY_KEY_ID: 'rzp_live_fixture',
        RAZORPAY_KEY_SECRET: 'fixture',
        BREVO_API_KEY: 'fixture',
        SUPPORT_ALERT_FROM: 'support@example.org',
        SUPPORT_ALERT_EMAIL: 'owner@gmail.com',
      },
      outboundService: async (req) => {
        if (req.url.startsWith('https://api.github.com/')) return Response.json([]);
        calls++;
        const items = req.url.includes('/payments')
          ? [{ ...payment('Recovery'), created_at: Math.floor(Date.now() / 1000) }]
          : [];
        return Response.json({ entity: 'collection', items, count: items.length });
      },
    }),
  );
  try {
    const db = await mf.getD1Database('DB');
    for (const sql of (await readFile('migrations/0001_contributions.sql', 'utf8'))
      .split(';')
      .filter((s) => s.trim()))
      await db.prepare(sql).run();
    const worker = await mf.getWorker();
    const tick = () => worker.scheduled({ cron: '10,25,40,55 * * * *' });
    await tick();
    assert.equal(calls, 2);
    assert.equal((await db.prepare('SELECT amount FROM contributions').first()).amount, 100);
    await tick();
    assert.equal(calls, 2);
    await db.prepare("UPDATE sync_clock SET trigger='schedule' WHERE trigger='cloudflare'").run();
    await tick();
    assert.equal(calls, 2);
    await db.prepare('UPDATE sync_clock SET completed=unixepoch()-3600').run();
    await tick();
    assert.equal(calls, 4);
    await worker.scheduled({ cron: '12,27,42,57 * * * *' });
    assert.equal(
      await db
        .prepare("SELECT COUNT(*) n FROM sync_clock WHERE trigger IN ('cloudflare-check','cloudflare-mail')")
        .first('n'),
      2,
    );
    assert.equal(calls, 4);
  } finally {
    await mf.dispose();
  }
});
