// Build-time public data only. Never forward the environment to either client.
function page(value) {
  if (!/^https:\/\/(?:rzp\.io\/(?:l|rzp)|pages\.razorpay\.com)\/[a-zA-Z0-9_-]+(?:\/view)?\/?$/.test(value))
    throw Error(
      'Use a public Razorpay Payment Page URL on rzp.io or pages.razorpay.com without query parameters.',
    );
  return value;
}

export function cloudflareSupport(env) {
  const config = { SITE_SUPPORT_EMAIL: env.SITE_SUPPORT_EMAIL };
  if (
    env.PAYMENT_ENV !== 'production' ||
    env.SITE_PAYMENTS_CONFIRMED !== 'true' ||
    (env.CF_PAGES_BRANCH && env.CF_PAGES_BRANCH !== 'main') ||
    (env.SITE_URL || 'https://bolketype.shahji.dev/').replace(/\/$/, '') !== 'https://bolketype.shahji.dev'
  )
    return publicSupport(config);
  const wall = { sponsorApi: true };
  // Keep each merchant's links together. Never mix overrides with the default account.
  if (!Object.keys(env).some((name) => name.startsWith('SITE_RAZORPAY_'))) {
    return {
      ...wall,
      ...publicSupport({
        ...config,
        SITE_RAZORPAY_PAGE: 'https://rzp.io/rzp/dKaqphwZ',
        SITE_RAZORPAY_71: 'https://rzp.io/rzp/y0dHZk3B',
        SITE_RAZORPAY_299: 'https://rzp.io/rzp/rIQraf2',
        SITE_RAZORPAY_499: 'https://rzp.io/rzp/PjEza86',
        SITE_RAZORPAY_1111: 'https://rzp.io/rzp/iMXx8hu',
      }),
    };
  }
  if (!env.SITE_RAZORPAY_PAGE?.trim()) throw Error('Set a custom Razorpay page when overriding links.');
  return {
    ...wall,
    ...publicSupport({
      ...config,
      SITE_RAZORPAY_PAGE: env.SITE_RAZORPAY_PAGE,
      SITE_RAZORPAY_71: env.SITE_RAZORPAY_71,
      SITE_RAZORPAY_299: env.SITE_RAZORPAY_299,
      SITE_RAZORPAY_499: env.SITE_RAZORPAY_499,
      SITE_RAZORPAY_1111: env.SITE_RAZORPAY_1111,
    }),
  };
}

export function publicSupport(env, desktop = false) {
  const checkoutMode = env.BOLKE_LOCAL_CHECKOUT;
  if (checkoutMode) {
    if (
      !['simulation', 'test'].includes(checkoutMode) ||
      env.CI ||
      env.SITE_RAZORPAY_PAGE ||
      env.SITE_CHECKOUT ||
      env.SITE_UPI
    )
      throw Error('Local checkout requires a separate preview build without hosted payment links.');
    return { checkoutMode };
  }
  const custom = env.SITE_RAZORPAY_PAGE?.trim();
  const fixed = {};
  for (const n of [71, 299, 499, 1111]) {
    const url = env['SITE_RAZORPAY_' + n]?.trim();
    if (url) fixed[n] = page(url);
  }
  if (!custom && Object.keys(fixed).length) throw Error('Set SITE_RAZORPAY_PAGE for custom contributions.');
  if (desktop && !custom) return {};
  const upi = env.SITE_UPI?.trim() || '';
  const payee = env.SITE_PAYEE?.trim() || '';
  const paymentPage = env.SITE_CHECKOUT?.trim() || '';
  const email = env.SITE_SUPPORT_EMAIL?.trim() || '';
  if (!!upi !== !!payee || (upi && !/^[\w.+-]+@[\w.-]+$/.test(upi)))
    throw Error('Set both a public UPI address and payee name.');
  if ([upi, paymentPage, custom].filter(Boolean).length > 1)
    throw Error('Choose one checkout destination, Razorpay, UPI or SITE_CHECKOUT.');
  if (paymentPage) {
    const checkout = new URL(paymentPage);
    if (checkout.protocol !== 'https:' || checkout.username || checkout.password)
      throw Error('Use a public HTTPS checkout URL.');
  }
  if ((email || upi || paymentPage || custom) && !/^[\w.+-]+@[\w.-]+\.[a-z]+$/i.test(email))
    throw Error('Set a public support email for sponsor requests.');
  if (custom) {
    const urls = [page(custom), ...Object.values(fixed)].map((url) => url.replace(/\/$/, ''));
    if (new Set(urls).size !== urls.length) throw Error('Each Razorpay price needs a distinct page.');
    return { email, razorpay: { custom, fixed } };
  }
  return email ? { upi, payee, paymentPage, email } : {};
}
