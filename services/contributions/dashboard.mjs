import { mount } from './dashboard-client.mjs';
import { styles } from './dashboard-styles.mjs';

const paths = {
  Overview: 'M3 3h7v8H3z M14 3h7v5h-7z M3 15h7v6H3z M14 12h7v9h-7z',
  Payments: 'M3 5h18v14H3z M3 10h18 M7 15h3',
  Razorpay: 'M4 8h16l-4-4 M20 16H4l4 4',
  Sponsors: 'M13 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M2 20a7 6 0 0 1 14 0 M18 7v6m-3-3h6',
  Exceptions: 'M12 3 2 21h20z M12 10v4m0 3v.2',
  Activity: 'M2 12h5l3-8 4 16 3-8h5',
  Insights:'M4 20V9m8 11V3m8 17v-7',
  Inbox: 'M3 5h18v14H3z M3 6l9 7 9-7',
  sync: 'M4 10a8 8 0 0 1 14-4l2 2 M20 3v5h-5 M20 14a8 8 0 0 1-14 4l-2-2 M4 21v-5h5',
  down: 'M12 3v12m-5-5 5 5 5-5 M4 16v5h16v-5',
  out: 'M10 4H4v16h6 M10 12h11l-4-4 M21 12l-4 4',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0 M15 15l6 6',
  plus: 'M12 4v16 M4 12h16',
};
const icon = (k) => `<svg class="ico" aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[k]}"/></svg>`;
const brand = '<b class="brand"><i><u></u><u></u><u></u><u></u><u></u></i>BolKe Type</b>';
export function dashboard(nonce) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Payments · BolKe Type</title><style nonce="${nonce}">${styles}</style></head><body>
<section id="login">${brand}<h1>Owner sign in</h1><p>Manage contributions, recover payments and review sponsor credits.</p>
<form id="enter"><label>Admin token<input id="token" type="password" required autocomplete="off"></label><button class="primary">Open dashboard</button></form>
<small>Private access · Your session expires after 15 minutes of inactivity.</small></section>
<div id="app" hidden><aside>${brand}<small>Workspace</small>
<nav>${['Overview', 'Payments', 'Razorpay', 'Sponsors', 'Exceptions', 'Activity', 'Inbox','Insights'].map((k) => `<button data-view="${k}">${icon(k)}${k}</button>`).join('')}</nav>
<footer><small>External tools</small><a href="https://dashboard.razorpay.com/" target="_blank" rel="noreferrer">Razorpay settlements ↗</a>
<a href="https://github.com/Shahji-01/BolkeType/actions/workflows/reconcile.yml" target="_blank" rel="noreferrer">Sync runs ↗</a>
<button id="lock">${icon('out')} Sign out</button></footer></aside>
<main>
<header><div><small id="context">Merchant account &nbsp; / &nbsp; INR</small><h1 id="heading">Overview</h1></div>
<div class="actions"><button id="refresh" title="Refresh records">Refresh</button><button id="sync" class="primary">${icon('sync')} Sync payments</button></div></header>
<div id="health"><span id="last"></span><button data-view="Activity">View activity →</button></div>
<section id="insights" hidden>
<div class="insight-grid"><article id="downloads"></article><article id="usage"></article><article id="sources"></article><article id="issues"></article></div>
<details><summary>Daily breakdown · India time</summary><div id="daily"></div></details>
<h2>Feature voting</h2><p>Titles appear on the public roadmap. Keep customer messages private.</p>
<form id="publishIdea" class="actions"><input required maxlength="90" placeholder="Public feature title" aria-label="Public feature title" id="ideaTitle"><button class="primary">Publish idea</button></form><div id="ideas"></div>
<h2>Launch toolkit</h2><label>Search Console performance · Chart.csv <input id="searchReport" type="file" accept=".csv"></label>
<p id="organic" role="status">View an English daily performance export in this browser. The file stays on your device.</p><p id="seo"></p><div class="actions"><a href="https://search.google.com/search-console" target="_blank" rel="noreferrer">Search Console ↗</a><a href="/sitemap.xml" target="_blank" rel="noreferrer">Sitemap ↗</a><a href="https://www.producthunt.com/posts/new" target="_blank" rel="noreferrer">Product Hunt ↗</a><a href="https://github.com/Shahji-01/BolkeType/releases" target="_blank" rel="noreferrer">Release notes ↗</a></div>
<p>Speak in English, Hindi or Hinglish and type anywhere on Windows. Try BolKe Type with local voice recognition.</p>
<div class="actions"><select aria-label="Campaign source" id="campaign"><option>producthunt</option><option>linkedin</option><option>x</option><option>reddit</option><option>whatsapp</option></select><button id="copyLaunch">Copy post with link</button></div></section>
<section id="inbox" hidden><div class="row"><h2 id="mailTitle">Website messages</h2><button id="compose" class="primary">Write email</button></div><p>Use Branded reply to send through Brevo or click an address to use your email app. Messages expire after 90 days.</p>
<div id="messages"></div><div class="actions"><button id="older">Previous</button><button id="newer">Next</button></div></section>
<div id="overview">
<div class="stats">${[
    ['total', 'Verified amount', 'Payments'],
    ['captures', 'Captures', 'Payments'],
    ['singles', '₹1 payments', 'Payments'],
    ['sponsors', 'Public sponsors', 'Sponsors'],
  ]
    .map(
      ([id, label, view]) =>
        `<button data-view="${view}" data-stat="${id}"><span>${label}${icon(view)}</span><strong id="${id}">—</strong><small>${id === 'sponsors' ? 'Currently listed' : 'Retained · 90 days'}</small></button>`,
    )
    .join('')}</div>
<div class="grid"><section><div class="row"><h2>Contribution trend</h2><select id="days" aria-label="Chart period"><option value="7">Last 7 days</option><option value="30" selected>Last 30 days</option><option value="90">Last 90 days</option></select></div>
<strong id="periodTotal"></strong><small id="periodCount"></small><div id="chart"></div><small id="point">Daily totals by D1 record date · IST</small></section>
<section><h2>Amount breakdown</h2><small>Verified value · same period</small><div id="mix"></div></section></div></div>
<section id="activity" hidden><h2>Reconciliation status</h2><div id="streams"></div><p>Hourly scans check recent Razorpay payments and processed refunds. Sync payments resumes interrupted batches. Disputes rely on signed webhooks.</p>
<h2>Payment to email</h2><form class="actions" id="traceForm"><input aria-label="Razorpay payment reference" id="traceId" placeholder="pay_…" required pattern="pay_[A-Za-z0-9]{1,64}" autocomplete="off"><button>Check payment</button></form><div id="trace" role="status"></div><p>Accepted means Brevo took the message. Confirm delivery in Brevo or the destination inbox.</p>
<h2>Contribution emails</h2>
<p id="mailMode" role="status">Loading delivery settings…</p>
<p>All INR contributions on this Razorpay account qualify. Sponsor names still need your approval. Support replies stay manual.</p>
<div class="actions"><button id="mailSwitch" disabled>Enable automation</button><button id="mailDrain" disabled>Process pending emails</button></div>
<div id="deliveryLog"></div>
<p>For delivery errors, check your Cloudflare Functions logs. Settlement amounts and payout dates are available in Razorpay.</p>
<a href="https://dash.cloudflare.com/" target="_blank" rel="noreferrer">Open Cloudflare ↗</a></section>
<section id="ledger"><div class="row"><h2 id="tableTitle">Recent payments</h2><div class="actions">
<button id="download">${icon('down')} CSV</button><button id="manageBtn">${icon('plus')} Manage payment</button></div></div>
<p id="caption"></p>
<div id="filters" class="actions"><label class="find">${icon('search')}<input type="search" id="search" placeholder="Reference, pay_ ID, name or amount" aria-label="Search ledger" maxlength="80"></label>
<select id="status" aria-label="Filter records"><option value="">All records</option><option value="verified">Verified</option><option value="singles">₹1 captures</option><option value="eligible">₹1,111+ unlisted</option><option value="sponsors">Sponsors</option><option value="blocked">Blocked</option></select>
<select id="period" aria-label="Record date"><option value="">All dates</option><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option></select>
<select id="sort" aria-label="Sort"><option value="">Newest first</option><option value="amount">Highest amount</option></select>
<button id="reset">Clear</button></div>
<div class="scroll"><table><thead id="columns"></thead><tbody id="rows"></tbody></table></div>
<div class="row" id="paging"><small id="page"></small><div class="actions"><button id="prev">Previous</button><button id="next">Next</button><button id="all" data-view="Payments">All payments →</button></div></div></section>
<p class="note" id="merchantNote">Merchant-wide INR records · Includes other pages on this account. Totals exclude blocked records and do not represent settled funds.</p>
</main></div>
<dialog id="composer" aria-labelledby="composeTitle"><div class="row"><h2 id="composeTitle">Write email</h2><button id="dismissMail" aria-label="Close email">✕</button></div>
<form id="draft" autocomplete="off">
<label>Template<select id="kind"><option value="reply">Support reply</option><option value="thanks">Contributor thank-you</option><option value="consent">Sponsor permission</option><option value="published">Sponsor credit published</option><option value="refund">Refund update</option></select></label>
<label>Recipient<input type="email" id="recipient" maxlength="254" required></label>
<label>Name (optional)<input id="recipientName" maxlength="80"></label>
<label>Message<textarea rows="9" id="letter" maxlength="3000" required></textarea></label>
<p>Use a verified contact address. Sending an email does not publish a credit or issue a refund.</p>
<button class="primary">Review email</button></form>
<div id="mailReview" hidden><p id="mailTo"></p><h3 id="mailSubject"></h3><p id="mailBody"></p><div class="actions"><button id="editMail">Edit</button><button class="primary" id="sendMail">Confirm and send</button></div></div>
<p id="mailNotice" role="status"></p></dialog>
<dialog id="drawer"><div class="row"><h2 id="drawerTitle">Manage a payment</h2><button id="close" aria-label="Close">✕</button></div><div id="detail"></div>
<form id="manage" autocomplete="off"><label>Action<select id="action"><option value="verify">Verify or recover</option><option value="approve">Publish or rename sponsor</option><option value="remove">Remove sponsor</option></select></label>
<label>Original Razorpay payment ID<input id="pid" required pattern="pay_[A-Za-z0-9]{1,64}" placeholder="pay_…"></label>
<label id="amount">Amount in rupees<input type="number" id="rupees" min="0.01" step="0.01" required></label>
<div id="listing" hidden><label>Approved name<input id="alias" maxlength="48"></label><label>Payer email<input type="email" id="email" maxlength="254"></label>
<label><input id="consent" type="checkbox">The payer approved this exact name.</label>
<label><input id="confirmed" type="checkbox">I checked the project page and dispute status.</label></div>
<button class="primary" id="submit">Verify or recover</button><p>Verification checks Razorpay and updates the ledger. No action here moves money.</p></form></dialog>
<div id="msg" role="status" hidden></div>
<script nonce="${nonce}">(${mount})();</script></body></html>`;
}
