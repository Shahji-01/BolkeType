/* global window, document */
(() => {
  const project = document.currentScript?.dataset.project;
  const { location, navigator } = window;
  const eligible = () =>
    window.top === window &&
    location.origin === 'https://bolketype.shahji.dev' &&
    ['/', '/index.html'].includes(location.pathname) &&
    !location.username &&
    !location.password &&
    (!location.search ||
      /^\?utm_source=(producthunt|linkedin|reddit|x|whatsapp|github|facebook|google)$/.test(
        location.search,
      )) &&
    (!location.hash ||
      (/^#[a-z-]+$/.test(location.hash) && !!document.getElementById(location.hash.slice(1)))) &&
    !navigator.globalPrivacyControl &&
    navigator.doNotTrack !== '1' &&
    !document.querySelector('input[type=password],input[autocomplete=one-time-code]') &&
    document.body.dataset.clarityMask === 'true';
  if (!/^[a-z0-9]{5,32}$/.test(project || '') || !eligible()) return;
  const key = 'bolke:clarity:v1:' + project;
  const panel = document.getElementById('analytics-choice');
  const settings = document.getElementById('analytics-settings');
  const yes = document.getElementById('analytics-yes');
  const no = document.getElementById('analytics-no');
  let started = false;
  function read() {
    try {
      const data = JSON.parse(window.localStorage.getItem(key));
      if (data?.until > Date.now() && typeof data.allow === 'boolean') return data.allow;
    } catch {
      /* Never infer consent. */
    }
    return null;
  }
  function signal(allowed) {
    window.clarity('consentv2', { ad_Storage: 'denied', analytics_Storage: allowed ? 'granted' : 'denied' });
  }
  function start() {
    if (started || !eligible() || read() !== true || window.clarity) return;
    started = true;
    const queue = function (...args) {
      queue.q.push(args);
    };
    queue.q = [];
    window.clarity = queue;
    signal(true);
    const script = document.createElement('script');
    script.async = true;
    script.referrerPolicy = 'no-referrer';
    script.src = 'https://www.clarity.ms/tag/' + project;
    document.head.append(script);
  }
  function stop() {
    if (!started) return;
    try {
      signal(false);
    } finally {
      location.reload();
    }
  }
  function choose(allow) {
    try {
      window.localStorage.setItem(key, JSON.stringify({ allow, until: Date.now() + 180 * 86400000 }));
    } catch {
      try {
        window.localStorage.removeItem(key);
      } catch {
        /* Storage blocked. */
      }
      allow = false;
    }
    panel.hidden = true;
    if (allow) start();
    else stop();
  }
  yes.onclick = () => choose(true);
  no.onclick = () => choose(false);
  settings.hidden = false;
  settings.onclick = () => {
    no.textContent = started ? 'Turn off' : 'Decline';
    yes.textContent = started ? 'Keep on' : 'Allow';
    document.getElementById('analytics-active').hidden = !started;
    panel.hidden = false;
    no.focus({ preventScroll: true });
  };
  window.addEventListener('storage', (e) => {
    if ((!e.key || e.key === key) && read() !== true) stop();
  });
  window.addEventListener('pageshow', () => {
    if (read() !== true || !eligible()) stop();
  });
  panel.hidden = read() !== null;
  start();
})();
