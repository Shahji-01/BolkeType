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
