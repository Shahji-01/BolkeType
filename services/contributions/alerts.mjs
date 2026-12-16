import { binding } from './d1.mjs';

export function alertsEnabled(env) {
  return Boolean(
    env.PAYMENT_ENV === 'production' &&
    env.BREVO_API_KEY &&
    /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(env.SUPPORT_ALERT_FROM || '') &&
    /^[a-zA-Z0-9._%+-]+@gmail\.com$/i.test(env.SUPPORT_ALERT_EMAIL || ''),
  );
}

// Keep only delivery metadata. An unavailable mail service must never reject feedback.
export async function notify(env, id) {
  if (!alertsEnabled(env)) return;
  try {
    const db = binding(env.DB);
    await db(`CREATE TABLE IF NOT EXISTS brevo_alerts(
      id TEXT PRIMARY KEY, queued INTEGER NOT NULL DEFAULT(unixepoch()),
      attempted INTEGER, state TEXT NOT NULL DEFAULT 'queued') STRICT`);
    await db('CREATE INDEX IF NOT EXISTS brevo_attempted ON brevo_alerts(attempted)');
    await db('CREATE INDEX IF NOT EXISTS brevo_pending ON brevo_alerts(state,queued)');
    if (id) {
      await db('INSERT OR IGNORE INTO brevo_alerts(id) VALUES(?)', id);
    } else {
      await db('DELETE FROM brevo_alerts WHERE queued < unixepoch()-7776000');
      if (!(await db("SELECT 1 FROM brevo_alerts WHERE state='queued' LIMIT 1")).length) return;
    }
    // Retry explicit transient rejections only. An interrupted send may already have succeeded.
    const pending = await db(
      `SELECT a.id,m.topic,m.created,m.name,m.reply,m.body FROM brevo_alerts a JOIN support_messages m ON a.id=m.id
       WHERE a.state='queued' AND m.resolved=0 AND a.queued > unixepoch()-172800
       AND (a.attempted IS NULL OR a.attempted < unixepoch()-300)
       AND (? IS NULL OR a.id=?) ORDER BY a.queued LIMIT 4`,
      id ?? null,
      id ?? null,
    );
    for (const message of pending) {
      // Reserve quota atomically, including concurrent sends and uncertain deliveries.
      const claim = await db(
        `UPDATE brevo_alerts SET attempted=unixepoch(),state='sending' WHERE id=? AND state='queued'
         AND (attempted IS NULL OR attempted < unixepoch()-300)
         AND (SELECT COUNT(*) FROM brevo_alerts WHERE attempted>=unixepoch()-86400 AND id<>?)<300
         RETURNING id`,
        message.id,
        message.id,
      );
      if (!claim.length) continue;
      const response = await globalThis.fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        redirect: 'manual',
        signal: globalThis.AbortSignal.timeout(4500),
        headers: {
          'api-key': env.BREVO_API_KEY,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sender: { name: 'BolKe Type', email: env.SUPPORT_ALERT_FROM },
          to: [{ email: env.SUPPORT_ALERT_EMAIL }],
          replyTo: { email: message.reply },
          headers: { idempotencyKey: message.id },
          subject: 'BolKe Type · ' + message.topic + ' · ' + message.id.slice(0, 8),
          textContent: [
            'New website message · ' + message.topic,
            new Date(message.created * 1000).toISOString(),
            '',
            'Name: ' + (message.name || 'Not provided'),
            'Email (unverified): ' + (message.reply || 'Not provided'),
            '',
            'Message:',
            message.body,
            '',
            '— End of visitor message —',
            message.reply ? 'Reply to this email to contact the visitor.' : 'No reply address provided.',
            'Manage this conversation in the private inbox:',
            'https://bolketype.shahji.dev/api/admin',
          ].join('\n'),
        }),
      });
      if (response.status === 201 && (await response.json()).messageId) {
        await db("UPDATE brevo_alerts SET state='accepted' WHERE id=?", message.id);
      } else {
        const state =
          response.status === 429 || response.status >= 500
            ? 'queued'
            : response.status >= 400
              ? 'rejected'
              : 'unknown';
        await db('UPDATE brevo_alerts SET state=? WHERE id=?', state, message.id);
        globalThis.console.warn('Support alert HTTP', response.status);
        if (state === 'queued') break;
      }
    }
  } catch {
    globalThis.console.warn('Support alert unavailable');
  }
}
