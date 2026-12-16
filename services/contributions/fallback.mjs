// No fetch handler. Bind only to the same production D1 and merchant as Pages.
import { binding } from './d1.mjs';
import { scheduler, reconcile } from './reconcile.mjs';
import { alertsEnabled } from './alerts.mjs';
import { drain } from './contribution-mail.mjs';
import { snapshot } from './insights.mjs';
export default {
  async scheduled(event, env) {
    if (
      !env.DB ||
      !alertsEnabled(env) ||
      !env.RAZORPAY_KEY_ID?.startsWith('rzp_live_') ||
      !env.RAZORPAY_KEY_SECRET
    )
      throw Error('Check DB, PAYMENT_ENV, Razorpay and Brevo configuration');
    const db = binding(env.DB);
    const clock = await scheduler(db);
    const heartbeat = (name) =>
      db('INSERT OR REPLACE INTO sync_clock(trigger,completed) VALUES(?,unixepoch())', name);
    if (event.cron === '12,27,42,57 * * * *') {
      await drain(env);
      await heartbeat('cloudflare-mail');
      return;
    }
    if (event.cron !== '10,25,40,55 * * * *') throw Error('Unknown schedule');
    const hour = Math.floor(Date.now() / 3600000);
    if (
      clock.some(
        (r) => ['schedule', 'cloudflare'].includes(r.trigger) && Math.floor(r.completed / 3600) === hour,
      )
    ) {
      await heartbeat('cloudflare-check');
      await snapshot(env).catch(() => {});
      return;
    }
    // One bounded page per stream per attempt. Later attempts resume larger scans.
    const { more } = await reconcile(env);
    if (!more) await heartbeat('cloudflare');
    await heartbeat('cloudflare-check');
  },
};
