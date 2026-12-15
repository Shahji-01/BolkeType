// Both the Pages binding and the private operator client use bound parameters.
export function binding(db) {
  if (!db) throw Error('Missing DB binding');
  return async (sql, ...params) => {
    const statement = db.prepare(sql);
    const { results } = await (params.length ? statement.bind(...params) : statement).all();
    return results;
  };
}

// Operator access stays local. No public admin route, credentials or private fields.
export function operator(env, request = fetch) {
  const { CLOUDFLARE_ACCOUNT_ID: account, CLOUDFLARE_D1_ID: database, CLOUDFLARE_API_TOKEN: token } = env;
  if (!/^[a-f0-9]{32}$/i.test(account || '') || !/^[a-f0-9-]{36}$/i.test(database || '') || !token)
    throw Error('Check the private Cloudflare D1 settings');
  const url =
    'https://api.cloudflare.com/client/v4/accounts/' + account + '/d1/database/' + database + '/query';
  return async (sql, ...params) => {
    const response = await request(url, {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ sql, params }),
    });
    if (!response.ok) throw Error('D1 request failed');
    const data = await response.json();
    if (!data.success || !Array.isArray(data.result?.[0]?.results)) throw Error('D1 operation failed');
    return data.result[0].results;
  };
}
