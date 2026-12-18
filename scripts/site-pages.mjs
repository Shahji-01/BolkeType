import { frame } from './site-frame.mjs';
import { writeFile } from 'node:fs/promises';
import { libraryFiles, writeLibrary } from './website-library.mjs';
const root = new URL(process.env.SITE_URL || 'https://shahji-01.github.io/BolkeType/');
if (root.protocol !== 'https:' || root.search || root.hash || root.username || root.password)
  throw Error('Use an HTTPS base URL without credentials, query or fragment.');
if (!root.pathname.endsWith('/')) root.pathname += '/';
const pages = ['', 'privacy.html', 'terms.html', 'refunds.html', ...libraryFiles.filter((f) => f !== '404.html')];
const url = (path) => new URL(path, root).href;
const contact =
  '<p>For questions or removal requests, use <a href="index.html#support">Support &amp; feedback</a>. GitHub issues are public. Never post private data there. For sponsor changes, reply privately to the original listing email.</p>';
const policies = [
  [
    'Privacy notice',
    'How BolKe Type handles microphone input, local speech models, history, cloud processing and sponsor requests.',
    `
<h2>Usage and feature voting</h2><p>Optional desktop reporting sends a random installation ID and app version once per active day. It is off by default and paused in local-only mode. We store a keyed hash for 30 days, with cleanup on the next reporting run. Turn reporting off to remove the ID from your device. Reports exclude recordings, transcripts and account details.</p><p>We count download clicks by source category for up to a year. We respect Do Not Track and Global Privacy Control for these counts. Voting saves a random browser ID locally and a separate hashed vote per idea on our server. Clearing browser storage resets your voting identity.</p>
<h2>Website and playground</h2>
<p>Where enabled, Microsoft Clarity loads only on the public homepage after you choose Allow. Microsoft receives network and device information, page URLs and masked interactions for session replay and heatmaps. We request analytics storage and deny ad storage. We mask page text, including the support and voice demo sections. We exclude the admin dashboard, sign-in and hosted payment pages. Change your choice using Analytics preferences above the homepage footer. Your browser stores your choice for up to 180 days. Declining leaves the site usable. <a href="https://privacy.microsoft.com/privacystatement">Microsoft privacy statement</a></p>
<p>We use your topic, message, email address and optional name to handle your request. We save them in a private Cloudflare D1 inbox and send a copy through Brevo to our support Gmail account. D1 messages expire after 90 days. Email copies have separate retention and can remain after dashboard deletion. To limit spam, we keep a daily keyed hash of your network address for one day. Expired D1 data is cleared the next time the inbox or submission service runs. Contact bolketype@shahji.dev for removal.</p>
<p>The sample text and film don’t need your microphone. The playground requests access when you start speaking. Your <a href="https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition">browser’s speech service</a> may transmit audio to its provider. Its privacy and retention settings apply. Type instead to skip speech processing.</p>
<p>Clean mode runs in the page. The site doesn’t send playground text to a project server or save it to local storage. Closing the playground clears its fields. Copied text can remain in clipboard history.</p>
<p>We serve fonts, images and video with the site. Hosting providers receive connection details. Cloudflare serves this site and processes requests for the sponsor wall. Downloads and external links may connect to GitHub or other providers.</p>
<h2>Windows app</h2>
<p>Local dictation uses a model downloaded to your computer. By default, audio is processed in memory. Encrypted recovery can retain audio if you turn it on. Dictation history starts enabled with 30 days of local retention. History is stored in a local database without separate transcript encryption. Disable history, adjust retention or delete entries in the app. Review vocabulary, notes and corrections separately.</p>
<p>Text can go to the focused application or clipboard. Choose Preview to check it first. Your editor and clipboard tools may retain it. Optional features such as selected text and screen assistance can use additional content with your approval.</p>
<p>Local-only mode blocks cloud speech and cloud rewriting. Enabling cloud services can send audio, text or prompts to the provider you choose. Check its policies before use. Model downloads, updates, searches, external actions and message delivery can also use the network.</p>
<h2>Byte Pocket</h2><p>Notes and clips can be exported as encrypted files or paired with Studio. Clear the clip after use. Manage exported files on your devices and keep the passphrase private. Your phone keyboard may use its own speech provider.</p>
<h2>Support and contact</h2><p>Razorpay processes contributions. When automatic verification is enabled, our server checks payment status with Razorpay. We store a hashed payment reference and amount for 90 days, with expired amounts cleared on the next verification or cleanup in Cloudflare D1. Refund and dispute markers remain to prevent relisting. Only an approved display name and year appear on the wall, with your consent. Contact bolketype@shahji.dev to request removal. Search engines may retain cached copies.</p>
<p>For custom contributions, we send your chosen amount to Razorpay to create a one-hour payment link. To limit repeated requests, we count attempts using a keyed hash of your network address that changes each hour. Old counters are cleared on the next request after the hour ends.</p>
<p>We may use your checkout email through Brevo to thank you, ask permission for a sponsor credit, confirm publication or confirm a processed refund. We retrieve the address from Razorpay when sending. Pending emails use encrypted payment details for up to 48 hours and delivery status is retained for 90 days, cleared at the next cleanup. Brevo and mailbox providers have their own retention periods.</p>
<h2 id="privacy-requests">Make a privacy request</h2>
<p>Email <a href="mailto:bolketype@shahji.dev?subject=Privacy%20request">bolketype@shahji.dev</a> with the subject “Privacy request” to ask for a copy, correction or deletion of your information, withdraw consent or raise a privacy concern.</p>
<p>Use the address you used to contact us or pay. Describe your request and include an approximate date or your public sponsor name if relevant. Never send passwords, verification codes, card details or private transcripts.</p>
<p>We may ask you to verify your request. We may need to keep some records for accounting or dispute resolution. To clear history stored on your computer, use the desktop app. To stop optional website recordings, open Analytics preferences on the homepage in the same browser when available.</p>${contact}`,
  ],
  [
    'Terms of use',
    'Guidelines for using the BolKe Type preview, reviewing voice transcripts and supporting development.',
    `
<h2>Using the preview</h2><p>BolKe Type is a free Windows preview. Features, hardware compatibility and availability can change. Download only from the project’s official release links. Check the signature status and checksum before installing.</p>
<h2>Review your work</h2><p>Recognition and rewriting can miss words or change meaning. Check names, amounts, dates, code, recipients and the active window before relying on a result. Use Preview for sensitive tasks and review external actions before confirming them.</p>
<h2>Respect other people</h2><p>Use only audio, documents and screen content you have permission to process. Get permission before recording others. Follow the rules of the services you connect and your workplace.</p>
<h2>Optional services</h2><p>Third-party speech, AI, messaging and payment providers have their own terms and may charge fees. You control which services you configure. Keep model files, credentials and backup passphrases secure.</p>
<h2>Contributions</h2><p>Contributions are optional, one-time and do not unlock features. A verified contribution of ₹1,111 or more qualifies for an optional public name. We may decline misleading or inappropriate names. See our <a href="refunds.html">refund and cancellation policy</a>.</p>
<h2>Changes and questions</h2><p>Check this page for updates when using a new version. Send feedback without private transcripts or payment information.</p>${contact}`,
  ],
  [
    'Refunds and cancellations',
    'How to request help with an accidental, incorrect or duplicate contribution to BolKe Type.',
    `<h2>One-time contributions</h2><p>BolKe Type is free. Coffee and pizza are symbolic gifts. No physical goods, subscription or paid features are included. You can close checkout before confirming payment. There is no recurring charge to cancel.</p>
<h2>Request a refund</h2><p>For duplicate, accidental or incorrect payments, email <a href="mailto:bolketype@shahji.dev?subject=Refund%20request">bolketype@shahji.dev</a> from the address used at checkout. Include the Razorpay payment ID, amount, date and a brief explanation. Keep these details out of public issues. Never send your PIN, OTP, passwords or full card or bank details.</p>
<h2>What happens next</h2><p>We review each request individually and reply by email. Approved refunds go through Razorpay to the original payment method. The time to receive the funds depends on the payment method and bank. If you were debited but have no confirmation, contact us before paying again.</p>
<h2>Sponsor names</h2><p>We remove listings associated with refunded or disputed payments. You can also request removal at any time without requesting a refund. This policy does not limit rights you have under applicable law.</p><p><a href="terms.html">Terms of use</a> · <a href="privacy.html">Privacy notice</a></p>`,
  ],
];
const verification=process.env.SITE_GOOGLE_VERIFICATION||'';
if(verification&&!/^[A-Za-z0-9_-]{10,160}$/.test(verification))throw Error('Use the Google verification content token only');
function meta(path, title, description) {
  return `<link rel="canonical" href="${url(path)}">
${verification?'<meta name="google-site-verification" content="'+verification+'">':''}
<meta property="og:site_name" content="BolKe Type">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:type" content="website">
<meta property="og:url" content="${url(path)}">
<meta property="og:image" content="${url('social.jpg')}">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Byte, the desktop voice typing companion for Windows">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${title}">
<meta name="twitter:description" content="${description}">
<meta name="twitter:image" content="${url('social.jpg')}">`;
}
export async function writePages(out, html, version, filename, digest, bytes, hostedUrl) {
  const write = (path, text) => {
    if (path.endsWith('.html')) {
      const { bar, footer } = frame(path, filename);
      text = text
        .replace('<!-- sitebar -->', bar)
        .replace('<!-- sitefoot -->', footer)
        .replace(
          '</head>',
          '<link rel="stylesheet" href="frame.css"><script defer src="navigation.js"></script></head>',
        );
      if (hostedUrl) {
        text = text.replaceAll('href="' + filename, 'href="' + hostedUrl);
      } else if (!digest) {
        text = text
          .replaceAll('download href="' + filename + '"', 'href="download.html"')
          .replaceAll('Get the app', 'Release status')
          .replaceAll('Download for Windows', 'Windows release status')
          .replaceAll('Get the Windows app →', 'Check release status →')
          .replaceAll('Unsigned preview', 'Coming soon')
          .replace('<a href="' + filename + '.sha256" download>SHA-256 checksum</a> ·', '');
      }
    }
    return writeFile(out + '/' + path, text);
  };
  await writeLibrary(write, meta, root, version, filename, digest, bytes);
  for (const [i, [heading, description, body]] of policies.entries()) {
    const title = heading + ' · BolKe Type';
    await write(
      pages[i + 1],
      `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title}</title><meta name="description" content="${description}">${meta(pages[i + 1], title, description)}<link rel="stylesheet" href="site.css"><link rel="icon" href="mark.webp"></head>
<body class="policy" id="top"><div class="policy-bar"><!-- sitebar --></div><main><h1>${heading}</h1><p>Updated 16 December 2026</p>${body}</main><!-- sitefoot --></body></html>`,
    );
  }
  const title = html.match(/<title>(.*?)<\/title>/)[1];
  const description = html.match(/name="description"\s+content="([^"]+)"/)[1];
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: 'BolKe Type',
    operatingSystem: 'Windows x64',
    applicationCategory: 'ProductivityApplication',
    softwareVersion: version,
    url: url(''),
    image: url('social.jpg'),
    description,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' },
  };
  await write(
    'index.html',
    html.replace(
      '</head>',
      meta('', title, description) +
        '<script type="application/ld+json">' +
        JSON.stringify(schema) +
        '</script></head>',
    ),
  );
  await write('robots.txt', 'User-agent: *\nAllow: /\nSitemap: ' + url('sitemap.xml') + '\n');
  await write(
    'sitemap.xml',
    '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
      pages.map((p) => '<url><loc>' + url(p) + '</loc></url>').join('') +
      '</urlset>',
  );
}
