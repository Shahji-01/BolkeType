// Strip provider parameters before rendering. Only the verified ledger confirms payments.
export function onRequestGet() {
  return new globalThis.Response(null, {
    status: 303,
    headers: {
      Location: '/thanks-custom',
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
    },
  });
}
