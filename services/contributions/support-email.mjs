const site = 'https://bolketype.shahji.dev';
const inbox = site + '/api/admin';
const styles = {
  Feedback: ['#006556', '#def8ef', 'New feedback'],
  Question: ['#2445bd', '#e8edff', 'New question'],
  'Bug report': ['#ab3220', '#ffebe6', 'New bug report'],
  'Custom request': ['#6435ad', '#f0e8ff', 'New custom request'],
};
const entities = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
  '{': '&#123;',
  '}': '&#125;',
};
const escape = (s) => s.replace(/[&<>"'{}]/g, (c) => entities[c]);
const clock = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
});
const table = 'role="presentation" cellpadding="0" cellspacing="0" border="0"';

export function supportEmail({ topic, id, created, name, reply, body }) {
  const [ink, tint, title] = styles[topic];
  const ref = id.slice(0, 8);
  const date = clock.format(new Date(created * 1000)) + ' IST';
  const subject = 'BolKe Type · ' + topic + ' · ' + ref;
  const contact = name || 'Website visitor';
  const compose =
    'mailto:' +
    encodeURIComponent(reply).replace('%40', '@') +
    '?subject=' +
    encodeURIComponent('Re: ' + subject);
  const textContent = [
    title + ' · ' + date,
    '',
    contact,
    'Reply address (unverified): ' + reply,
    '',
    'Message:',
    body,
    '',
    '— End of visitor message —',
    'Reply to this email to contact the visitor.',
    'Open dashboard: ' + inbox,
  ].join('\n');
  return render({ subject, textContent, topic, contact, body, ref, compose, date, reply, title, ink, tint });
}

const templates = {
  reply: ['Support', 'A reply from BolKe Type', 'Open BolKe Type', '/'],
  thanks: ['Contributor', 'Thank you for supporting BolKe Type', 'Explore BolKe Type', '/'],
  consent: ['Sponsorship', 'How should we credit you?', 'About sponsorship', '/#support'],
  published: ['Sponsor wall', 'Your sponsor credit is live', 'View sponsor wall', '/#support'],
  refund: ['Support', 'An update on your refund request', 'Read the refund policy', '/refunds.html'],
  processed: ['Refund', 'Your refund was processed', 'Read the refund policy', '/refunds.html'],
  sponsor: ['Sponsorship', 'Thank you for sponsoring BolKe Type', 'View sponsor wall', '/#support'],
  owner: ['Contributions', 'New contribution', 'Open dashboard', '/api/admin'],
};

export function customerEmail({ kind, name, body }) {
  if (!Object.hasOwn(templates, kind)) throw Error('Unknown template');
  const [topic, title, primary, path] = templates[kind];
  const contact = name ? 'Hi ' + name + ',' : 'Hello,';
  const subject = title + (title.includes('BolKe Type') ? '' : ' · BolKe Type');
  const compose = site + path;
  const textContent = [
    title,
    '',
    contact,
    '',
    body,
    '',
    'BolKe Type',
    primary + ': ' + compose,
    'Reply to this email if you have any questions.',
  ].join('\n');
  return render({
    subject,
    textContent,
    topic,
    title,
    contact,
    body,
    primary,
    compose,
    ink: '#3445b5',
    tint: '#edf0ff',
  });
}

function render({
  subject,
  textContent,
  topic,
  contact,
  body,
  ref,
  compose,
  date,
  reply,
  title,
  ink,
  tint,
  primary,
}) {
  const internal = Boolean(ref);
  const header = internal || topic === 'Contributions' ? 'support-header' : 'mail-header';
  const htmlContent = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${subject}</title>
<style>
@media only screen and (max-width:480px){
 .frame{padding:12px 6px!important}.content{padding:22px 18px!important}
 .action{display:block!important;text-align:center!important;padding:0 0 10px!important}
 .action a{display:block!important}.stamp{font-size:12px!important}
}
</style></head>
<body style="margin:0;padding:0;background:#f1f4fb;font-family:Arial,Helvetica,sans-serif">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all">${internal ? title + ' from ' + escape(contact) + ' · ' + date : escape(body.slice(0, 100))}</div>
<table ${table} width="100%" bgcolor="#f1f4fb"><tr><td align="center" class="frame" style="padding:32px 12px">
<!--[if mso]><table role="presentation" width="600"><tr><td><![endif]-->
<table ${table} width="100%" bgcolor="#ffffff" style="max-width:600px;table-layout:fixed;border-radius:20px;box-shadow:0 8px 30px #dde3f2;color:#131b33">
<tr><td bgcolor="#191951" style="border-radius:20px 20px 0 0">
<img src="${site}/${header}.jpg" width="600" alt="BolKe Type" style="display:block;border:0;width:100%;max-width:600px;height:auto;border-radius:20px 20px 0 0;color:#ffffff;font-size:20px;line-height:48px"></td></tr>
<tr><td class="content" style="padding:30px 36px 28px">
<table ${table} width="100%"><tr>
<td><span style="display:inline-block;background:${tint};color:${ink};font-size:12px;font-weight:bold;line-height:18px;border-radius:14px;padding:5px 11px">${topic}</span></td>
<td align="right" class="stamp" style="font-size:13px;color:#52617a">${date || ''}</td></tr></table>
<h1 dir="auto" style="margin:22px 0 5px;font-size:26px;line-height:32px;letter-spacing:-0.7px;overflow-wrap:anywhere;word-break:break-word">${escape(internal ? contact : title)}</h1>
${internal ? `<a href="${compose}" style="font-size:15px;line-height:22px;color:#344fca;text-decoration:none;word-break:break-all">${escape(reply)}</a>` : ''}
<div style="margin:24px 0;border-top:1px solid #e4e8f1;padding-top:22px">
${internal ? '<div style="font-size:11px;letter-spacing:1.5px;font-weight:bold;color:#536381">MESSAGE</div>' : '<strong>' + escape(contact) + '</strong>'}
<div dir="auto" style="font-size:17px;line-height:27px;margin-top:10px;color:#222c42;overflow-wrap:anywhere;word-break:break-word">${escape(body).replace(/\r\n?|\n/g, '<br>')}</div></div>
<table ${table} width="100%"><tr>
<td class="action" style="padding-right:12px">
<a href="${compose}" style="display:inline-block;background:#304ee5;color:white;border-radius:10px;font-size:15px;font-weight:bold;line-height:22px;text-decoration:none;padding:12px 22px">${primary || 'Reply by email'}</a></td>
${internal ? `<td class="action" align="right"><a href="${inbox}" style="display:inline-block;color:#36496e;font-size:14px;font-weight:bold;line-height:22px;padding:12px 0;text-decoration:none">Open dashboard &nbsp;↗</a></td>` : ''}
</tr></table>
<p style="margin:16px 0 0;color:#5b677d;font-size:13px;line-height:20px">${internal ? 'You can also reply directly in Gmail. The visitor’s address is unverified.' : 'Questions? Reply to this email to reach BolKe Type support.'}</p>
</td></tr></table>
<!--[if mso]></td></tr></table><![endif]-->
<div style="padding:20px 6px 0;color:#5c6881;font-size:12px">BolKe Type &nbsp;·&nbsp; ${internal ? 'Website support &nbsp;·&nbsp; #' + ref : 'bolketype.shahji.dev'}</div>
</td></tr></table></body></html>`;
  return { subject, textContent, htmlContent };
}
