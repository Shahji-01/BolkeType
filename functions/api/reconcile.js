import { createRemoteJWKSet, jwtVerify } from 'jose';
import { reconcile, scheduler } from '../../services/contributions/reconcile.mjs';
import { binding } from '../../services/contributions/d1.mjs';
import { notify } from '../../services/contributions/alerts.mjs';
import { snapshot } from '../../services/contributions/insights.mjs';
import { drain } from '../../services/contributions/contribution-mail.mjs';

const issuer = 'https://token.actions.githubusercontent.com';
const keys = createRemoteJWKSet(new globalThis.URL(issuer + '/.well-known/jwks'));
const repository = 'Shahji-01/BolkeType';
const audience = 'https://bolketype.shahji.dev/api/reconcile';
const service = 'https://bolketype.pages.dev/api/reconcile';
const response = (status) =>
  new globalThis.Response(null, { status, headers: { 'Cache-Control': 'no-store' } });

export async function onRequest({ request, env, waitUntil }) {
  if (
    request.method !== 'POST' ||
    ![service, audience].includes(request.url) ||
    env.PAYMENT_ENV !== 'production'
  )
    return response(404);
  const auth = request.headers.get('Authorization') || '';
  let trigger;
  if (!auth.startsWith('Bearer ')) return response(401);
  try {
    const { payload } = await jwtVerify(auth.slice(7), keys, {
      issuer,
      audience,
      algorithms: ['RS256'],
      maxTokenAge: '5m',
      requiredClaims: ['exp', 'iat'],
    });
    if (
      payload.repository_id !== '1495907525' ||
      payload.repository !== repository ||
      payload.ref !== 'refs/heads/main' ||
      payload.workflow_ref !== repository + '/.github/workflows/reconcile.yml@refs/heads/main' ||
      !['schedule', 'workflow_dispatch', 'push'].includes(payload.event_name)
    )
      return response(403);
    trigger = payload.event_name;
  } catch {
    return response(401);
  }
  try {
    const task = request.headers.get('X-Bolke-Task');
    if (task === 'mail') {
      return response((await drain(env)) ? 202 : 204);
    }
    const db = binding(env.DB);
    const clock = await scheduler(db);
    if (
      task === 'hourly' &&
      trigger === 'schedule' &&
      clock.some(
        (r) =>
          ['schedule', 'cloudflare'].includes(r.trigger) &&
          Math.floor(r.completed / 3600) === Math.floor(Date.now() / 3600000),
      )
    ) {
      waitUntil(snapshot(env).catch(() => {}));
      return response(208);
    }
    waitUntil(notify(env));
    const { more } = await reconcile(env);
    if (!more)
      await db('INSERT OR REPLACE INTO sync_clock(trigger,completed) VALUES(?,unixepoch())', trigger);
    return response(more ? 202 : 204);
  } catch {
    return response(503);
  }
}
