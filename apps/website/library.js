/* global document, location, window */
const find = (selector) => document.querySelector(selector);
if (find('base')) find('.skip').href = location.href.split('#')[0] + '#content';
const search = find('#search');
if (search) {
  const topics = [...document.querySelectorAll('details')];
  function filter() {
    const terms = search.value.toLowerCase().trim().split(/\s+/);
    let count = 0;
    for (const d of topics) {
      const text = d.textContent.toLowerCase();
      d.hidden = !terms.every((word) => text.includes(word));
      if (!d.hidden) count++;
    }
    find('#matches').textContent = count
      ? count + ' topic' + (count === 1 ? '' : 's')
      : 'No matches. Try “model” or “shortcut”.';
  }
  function jump() {
    const topic = document.getElementById(location.hash.slice(1));
    if (topic?.matches('details')) {
      search.value = '';
      filter();
      topic.open = true;
      topic.scrollIntoView();
    }
  }
  search.addEventListener('input', filter);
  window.addEventListener('hashchange', jump);
  filter();
  jump();
}
if (find('#done')) {
  const checks = [...document.querySelectorAll('.step input')];
  function progress() {
    const n = checks.filter((el) => el.checked).length;
    find('progress').value = n;
    find('#done').textContent = n === checks.length ? 'All set!' : n + ' of ' + checks.length + ' complete';
    document.body.classList.toggle('celebrate', n === checks.length);
  }
  checks.forEach((el) => el.addEventListener('change', progress));
  progress();
}
if (find('#calculator')) {
  const ranges = [...document.querySelectorAll('.calc input')];
  function calculate() {
    const [words, typing, speech, review] = ranges.map((el) => {
      el.previousElementSibling.querySelector('b').textContent = el.value;
      return el.valueAsNumber;
    });
    const manual = words / typing;
    const voice = words ? words / speech + review : 0;
    const difference = Math.round((manual - voice) * 5);
    find('#result').textContent =
      difference === 0 ? 'About even' : Math.abs(difference) + ' min ' + (difference > 0 ? 'saved' : 'extra');
    find('#math').textContent =
      +manual.toFixed(1) + ' min typing vs ' + +voice.toFixed(1) + ' min dictating and reviewing per day.';
  }
  ranges.forEach((el) => el.addEventListener('input', calculate));
  find('#reset-speed').addEventListener('click', () => {
    ranges.forEach((el) => (el.value = el.defaultValue));
    calculate();
  });
  calculate();
}
find('#install')?.addEventListener('click', () => {
  find('#next').hidden = false;
  document.body.classList.add('celebrate');
});
