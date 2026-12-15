import { createServer } from 'node:http';
import { readFileSync, mkdirSync } from 'node:fs';
import { provider, ledger } from './orders.mjs';

const simulation = process.argv.includes('--simulate');
const mode = simulation ? 'simulation' : 'test';
const port = 48373;
const host = '127.0.0.1:' + port;
const origin = 'http://' + host;
const gateway = provider(simulation);
mkdirSync('.local', { recursive: true });
const orders = ledger('.local/razorpay-' + mode + '.sqlite', gateway);
const html = readFileSync(new URL('./checkout.html', import.meta.url), 'utf8').replaceAll('__MODE__', mode);
const valid = (token) =>
  typeof token === 'string' && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(token);
const server = createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Frame-Options', 'DENY');
  function send(data, code = 200) {
    res.writeHead(code, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(data));
  }
  if (req.headers.host !== host) return send({}, 403);
  try {
    const url = new URL(req.url, origin);
    if (req.method === 'GET' && url.pathname === '/' + mode) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(html);
      return;
    }
    if (req.method === 'GET' && url.pathname === '/' + mode + '/status') {
      const token = url.searchParams.get('token');
      if (!valid(token)) return send({}, 400);
      res.setHeader('Access-Control-Allow-Origin', '*');
      const { state, amount, simulated } = orders.status(token);
      return send({ state, amount, simulated });
    }
    if (
      req.method !== 'POST' ||
      req.headers.origin !== origin ||
      req.headers['content-type'] !== 'application/json'
    )
      return send({}, 403);
    let body = '';
    for await (const chunk of req) {
      body += chunk;
      if (body.length > 4096) return send({}, 413);
    }
    const { token, amount, result } = JSON.parse(body);
    if (!valid(token)) return send({}, 400);
    switch (url.pathname) {
      case '/' + mode + '/order':
        return send(await orders.create(token, amount));
      case '/' + mode + '/verify':
        return send(await orders.verify(token, result));
      case '/' + mode + '/simulate':
        return send(await orders.simulate(token));
      case '/' + mode + '/cancel':
        return send(orders.stop(token, 'cancelled'));
      case '/' + mode + '/fail':
        return send(orders.stop(token, 'failed'));
      default:
        return send({}, 404);
    }
  } catch {
    send({ error: 'Unable to confirm the order. Check payment status before trying again.' }, 400);
  }
});
let busy = false;
setInterval(async () => {
  if (busy) return;
  busy = true;
  try {
    for (const { token } of orders.pending()) await orders.reconcile(token).catch(() => {});
  } finally {
    busy = false;
  }
}, 8000).unref();
server.listen(port, '127.0.0.1', () => console.log('BolKe Type checkout · ' + mode + ' · ' + origin));
