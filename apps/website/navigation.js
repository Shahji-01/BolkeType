/* global document, window */
const toggle = document.querySelector('.sitebar .menu');
const navigation = document.querySelector('#navigation');
const mobileLayout = window.matchMedia('(max-width: 1020px)');
function setMenu(open) {
  toggle.setAttribute('aria-expanded', String(open));
  navigation.classList.toggle('open', open);
}
toggle.addEventListener('click', () => {
  const open = !navigation.classList.contains('open');
  setMenu(open);
  if (open) navigation.querySelector('a').focus({ preventScroll: true });
});
document.addEventListener('click', (e) => {
  if (!toggle.contains(e.target)) setMenu(false);
});
document.addEventListener('focusin', (e) => {
  if (!toggle.contains(e.target) && !navigation.contains(e.target)) setMenu(false);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && navigation.classList.contains('open')) {
    setMenu(false);
    toggle.focus({ preventScroll: true });
  }
});
mobileLayout.addEventListener('change', () => setMenu(false));

if (window.location.origin === 'https://bolketype.shahji.dev') {
  const submit = (data) =>
    window.fetch('/api/metrics', {
      method: 'POST',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
      keepalive: true,
    });
  function source() {
    const tag = new window.URL(window.location.href).searchParams.get('utm_source');
    const host = document.referrer ? new window.URL(document.referrer).hostname : '';
    const names = ['github', 'linkedin', 'x', 'whatsapp', 'producthunt', 'reddit', 'google', 'facebook'];
    if (names.includes(tag)) return tag;
    if (!host || host === window.location.hostname) return 'direct';
    return names.find((n) => host === n + '.com' || host.endsWith('.' + n + '.com')) || 'other';
  }
  document.addEventListener('click', (e) => {
    if (window.navigator.globalPrivacyControl || window.navigator.doNotTrack === '1') return;
    const a = e.target.closest('a');
    if (a?.dataset.share) void submit({ kind: 'share', label: a.dataset.share }).catch(() => {});
    else if (a?.hostname === 'github.com' && a.pathname.endsWith('.exe'))
      void submit({ kind: 'download', label: source() }).catch(() => {});
  });
  const roadmap = document.getElementById('roadmap');
  if (roadmap) {
    const list = roadmap.querySelector('div');
    async function loadIdeas() {
      list.textContent = 'Checking the roadmap…';
      try {
        const res = await window.fetch('/api/metrics', { credentials: 'omit' });
        if (!res.ok) throw Error();
        const ideas = await res.json();
        list.textContent = ideas.length ? '' : 'No open votes yet. Suggest an idea in Get in touch.';
        for (const item of ideas) {
          const row = document.createElement('p'),
            button = document.createElement('button');
          const key = 'voted-' + item.id;
          row.textContent =
            item.title + ' · ' + item.status + ' · ' + item.votes + (item.votes === 1 ? ' vote' : ' votes');
          button.disabled = !!window.localStorage.getItem(key);
          button.textContent = button.disabled ? 'Voted ✓' : 'Vote';
          button.onclick = async () => {
            button.disabled = true;
            try {
              const id = window.localStorage.getItem('voter') || window.crypto.randomUUID();
              window.localStorage.setItem('voter', id);
              if (!(await submit({ kind: 'vote', label: item.id, id })).ok) throw Error();
              window.localStorage.setItem(key, '1');
              await loadIdeas();
            } catch {
              button.disabled = false;
              button.textContent = 'Retry vote';
            }
          };
          if (['Open', 'Planned'].includes(item.status)) row.append(button);
          list.append(row);
        }
      } catch {
        list.textContent = 'Unable to load votes. Check browser storage and reopen to retry.';
      }
    }
    roadmap.hidden = false;
    roadmap.ontoggle = () => {
      if (roadmap.open) void loadIdeas();
    };
  }
}
