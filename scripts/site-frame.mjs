const brand = '<img width="32" height="32" alt="" src="mark.webp">BolKe Type';
const product = {
  '#features': 'Features',
  '#byte': 'Companions',
  '#model-picker': 'Models',
  'compare.html': 'Compare',
  '#support': 'Support',
};
const groups = {
  Product: {
    '#demo': 'Try dictation',
    '#why': 'Why BolKe Type?',
    'pocket.html': 'Byte Pocket',
    'download.html': 'Download for Windows',
  },
  Resources: {
    'getting-started.html': 'Getting started',
    'docs.html': 'Documentation',
    '#faq': 'FAQ',
    'changelog.html': 'Changelog',
    'refunds.html': 'Refunds and cancellations',
  },
  Project: { 'about.html': 'About', '#support': 'Support & feedback', '#privacy': 'How privacy works' },
};
export function frame(page, installer) {
  const home = page === 'index.html' ? '' : 'index.html';
  const anchor = (path, label) =>
    path === 'download.html'
      ? `<a download href="${installer}" title="Unsigned preview · Windows x64">${label}</a>`
      : `<a href="${path.startsWith('#') ? home : ''}${path}"${page === path ? ' aria-current="page"' : ''}>${label}</a>`;
  const links = (items) =>
    Object.entries(items)
      .map(([path, label]) => anchor(path, label))
      .join('');
  const logo = `<a class="wordmark" href="${home || '#top'}">${brand}</a>`;
  const bar = `<div class="sitebar">${logo}
 <nav id="navigation" aria-label="Main">${links(product)}</nav>
 <a class="get-app" download href="${installer}" title="Unsigned preview · Windows x64">Get the app <svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 2v10m-4-4 4 4 4-4M3 12v4h14v-4"/></svg></a>
 <button type="button" class="menu" aria-label="Toggle navigation" aria-expanded="false" aria-controls="navigation"><span></span><span></span></button></div>`;
  const instagram = '<a class="creator-profile" href="https://www.instagram.com/shahji.dev/" target="_blank" rel="noopener noreferrer" aria-label="Creator on Instagram, @shahji.dev (opens in a new tab)"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/></svg>@shahji.dev ↗</a>';
  const footer = `<footer class="sitefoot"><div class="directory"><div class="signature">${logo}<p>Private voice typing for Windows.<br>English, Hindi and Hinglish.</p><div class="soundmark" aria-hidden="true">${[6, 11, 18, 9, 23, 31, 12, 18, 7, 14, 23, 9, 6, 12, 5].map((h) => '<i style="height:' + h + 'px"></i>').join('')}</div></div>
 ${Object.entries(groups)
   .map(([title, items]) => `<div><strong>${title}</strong>${links(items)}${title === 'Project' ? instagram : ''}</div>`)
   .join('')}</div>
 <div class="footline"><span>© ${new Date().getFullYear()} BolKe Type</span>${anchor('privacy.html', 'Privacy')}${anchor('terms.html', 'Terms')}${page === '404.html' ? anchor('index.html', 'Home →') : '<a href="#top">Back to top ↑</a>'}</div></footer>`;
  return { bar, footer };
}
