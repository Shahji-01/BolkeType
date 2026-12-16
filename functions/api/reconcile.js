import { createRemoteJWKSet, jwtVerify } from 'jose';
import { reconcile } from '../../services/contributions/reconcile.mjs';
import { notify } from '../../services/contributions/alerts.mjs';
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
  } catch {
    return response(401);
  }
  try {
    if (request.headers.get('X-Bolke-Task') === 'mail') {
      return response((await drain(env)) ? 202 : 204);
    }
    waitUntil(notify(env));
    const { more } = await reconcile(env);
    return response(more ? 202 : 204);
  } catch {
    return response(503);
  }
}
