import { binding } from './d1.mjs';
const day = () => Math.floor((Date.now() / 1000 + 19800) / 86400);
const sources = [
  'direct',
  'other',
  'linkedin',
  'github',
  'google',
  'reddit',
  'producthunt',
  'x',
  'whatsapp',
  'facebook',
];
const version = /^\d{1,4}\.\d{1,4}\.\d{1,4}$/;
const schema = [
  'CREATE TABLE IF NOT EXISTS counters(day INTEGER,kind TEXT,label TEXT,n INTEGER NOT NULL,PRIMARY KEY(day,kind,label)) STRICT',
  'CREATE TABLE IF NOT EXISTS usage_days(day INTEGER,device TEXT,version TEXT,first_seen INTEGER,PRIMARY KEY(day,device)) STRICT',
  'CREATE TABLE IF NOT EXISTS ideas(id INTEGER PRIMARY KEY,title TEXT NOT NULL,status TEXT NOT NULL) STRICT',
  'CREATE TABLE IF NOT EXISTS ballots(idea INTEGER,voter TEXT,PRIMARY KEY(idea,voter)) STRICT',
  'CREATE TABLE IF NOT EXISTS issue_events(id INTEGER PRIMARY KEY,message TEXT,status TEXT,created INTEGER DEFAULT(unixepoch())) STRICT',
  'CREATE TABLE IF NOT EXISTS release_counts(day INTEGER PRIMARY KEY,total INTEGER,version TEXT,checked INTEGER) STRICT',
];
export async function setup(env) {
  await env.DB.batch(schema.map((sql) => env.DB.prepare(sql)));
  return binding(env.DB);
}
async function digest(env, id, purpose) {
  if (!env.BOLKE_ADMIN_TOKEN) throw Error('Missing salt');
  const bytes = new globalThis.TextEncoder();
  const key = await globalThis.crypto.subtle.importKey(
    'raw',
    bytes.encode(env.BOLKE_ADMIN_TOKEN),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  return globalThis.btoa(
    String.fromCharCode(
      ...new Uint8Array(await globalThis.crypto.subtle.sign('HMAC', key, bytes.encode(purpose + id))),
    ),
  );
}
export async function board(db) {
  return db(
    'SELECT i.id,i.title,i.status,COUNT(b.voter) votes FROM ideas i LEFT JOIN ballots b ON b.idea=i.id GROUP BY i.id ORDER BY votes DESC,i.id DESC LIMIT 50',
  );
}
export async function record(env, data) {
  const { kind, label, id } = data;
  const db = binding(env.DB);
  const today = day();
  if (kind === 'download' || kind === 'share') {
    if (!sources.includes(label)) return false;
    await db(
      'INSERT INTO counters VALUES(?,?,?,1) ON CONFLICT(day,kind,label) DO UPDATE SET n=n+1',
      today,
      kind,
      label,
    );
    return true;
  }
  if (
    typeof id !== 'string' ||
    !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(id)
  )
    return false;
  if (kind === 'usage' && typeof label === 'string' && version.test(label)) {
    const device = await digest(env, id, 'usage/');
    await db(
      'INSERT INTO usage_days VALUES(?,?,?,?) ON CONFLICT(day,device) DO UPDATE SET version=excluded.version',
      today,
      device,
      label,
      Number(data.first === true),
    );
    return true;
  }
  if (kind === 'vote' && Number.isSafeInteger(label)) {
    const voter = await digest(env, id, 'vote/' + label + '/');
    const [idea] = await db('SELECT status FROM ideas WHERE id=?', label);
    if (!idea || !['Open', 'Planned'].includes(idea.status)) return false;
    await db(
      "INSERT OR IGNORE INTO ballots SELECT id,? FROM ideas WHERE id=? AND status IN ('Open','Planned')",
      voter,
      label,
    );
    return true;
  }
  return false;
}
export async function snapshot(env) {
  const db = await setup(env);
  const today = day();
  await db('DELETE FROM usage_days WHERE day<?', today - 29);
  await db('DELETE FROM counters WHERE day<?', today - 364);
  await db('DELETE FROM issue_events WHERE created<unixepoch()-7776000');
  const [last] = await db('SELECT * FROM release_counts ORDER BY day DESC LIMIT 1');
  if (last?.day === today && last.checked > Date.now() / 1000 - 1800) return;
  const res = await globalThis.fetch(
    'https://api.github.com/repos/Shahji-01/BolkeType/releases?per_page=100',
    {
      headers: { 'User-Agent': 'BolKe-Type-Stats' },
      redirect: 'manual',
      signal: globalThis.AbortSignal.timeout(4500),
    },
  );
  if (!res.ok) return;
  const releases = await res.json();
  let total = 0,
    latest = '';
  for (const r of releases) {
    const v = r.tag_name?.slice(1);
    if (r.draft || !version.test(v)) continue;
    const file = r.assets.find((a) => a.name === 'BolKe-Type-Setup-' + v + '.exe');
    if (!file || !Number.isSafeInteger(file.download_count)) continue;
    total += file.download_count;
    latest ||= v;
  }
  if (latest)
    await db('INSERT OR REPLACE INTO release_counts VALUES(?,?,?,unixepoch())', today, total, latest);
}
export async function insights(env, data) {
  const db = await setup(env);
  if (data.action === 'idea') {
    const title = String(data.title || '').trim();
    if (!title || title.length > 90 || !['Open', 'Planned', 'Shipped', 'Closed'].includes(data.status))
      throw Error('Invalid idea');
    if (data.id) await db('UPDATE ideas SET title=?,status=? WHERE id=?', title, data.status, data.id);
    else await db('INSERT INTO ideas(title,status) VALUES(?,?)', title, data.status);
  }
  const today = day();
  const daily = await db(
    "SELECT day,sum(n) AS clicks FROM counters WHERE kind='download' AND day>=? GROUP BY day ORDER BY day DESC",
    today - 29,
  );
  const sources = await db(
    'SELECT kind,label,sum(n) AS total FROM counters WHERE day>=? GROUP BY kind,label ORDER BY total DESC',
    today - 29,
  );
  const usage = await db(
    'SELECT day,COUNT(*) AS active,sum(first_seen) AS installs FROM usage_days WHERE day>=? GROUP BY day ORDER BY day DESC',
    today - 29,
  );
  const [activity] = await db(
    'SELECT count(distinct device) active FROM usage_days WHERE day>=?',
    today - 29,
  );
  const versions = await db(
    'SELECT version,count(*) AS installs FROM (SELECT device,version,max(day) FROM usage_days WHERE day>=? GROUP BY device) GROUP BY version ORDER BY installs DESC LIMIT 50',
    today - 29,
  );
  const releases = await db('SELECT * FROM release_counts ORDER BY day DESC LIMIT 31');
  const issues = (await db("SELECT 1 FROM sqlite_master WHERE name='support_messages'")).length
    ? await db(
        'SELECT topic,count(*) AS total,sum(1-resolved) AS open FROM support_messages WHERE created>=unixepoch()-2592000 GROUP BY topic',
      )
    : [];
  return {
    activity,
    today,
    daily,
    sources,
    usage,
    versions,
    releases,
    issues,
    ideas: await board(db),
    verifiedTag: !!env.SITE_GOOGLE_VERIFICATION,
  };
}
