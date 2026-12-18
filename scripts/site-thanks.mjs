import { writeFile } from 'node:fs/promises';

const notes = [
  ['coffee', 'Coffee', 'Coffee for Byte', 'Shukriya!', 'Byte is wide awake and ready for your next big idea. Thanks for the coffee.'],
  ['pizza', 'Pizza', 'Pizza for Byte', 'Last slice?', 'Byte saved it for you. Thanks for treating our tiny team to a pizza party.'],
  ['development', 'Development', 'Development support', 'Dil se thanks.', 'Your support gives us more time to fix the little things that make voice typing feel effortless.'],
  ['sponsor', 'Sponsorship', 'Project sponsor', 'You made our day.', 'Byte is doing a happy dance. After we verify your sponsorship, we’ll ask before adding your name to the sponsor wall.'],
  ['custom', 'Contribution', 'A little extra love', 'Thank you.', 'Every bit helps keep BolKe Type free. Byte sends a tiny high five your way.'],
];

export async function writeThanks(out) {
  for (const [slug, title, label, heading, note] of notes) {
    await writeFile(out + '/thanks-' + slug + '.html', `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'self'; img-src 'self'; font-src 'self'; base-uri 'none'; form-action 'none'">
<title>Thank you · ${title} · BolKe Type</title>
<link rel="icon" href="mark.webp">
<link rel="stylesheet" href="thanks.css">
</head>
<body class="${slug}">
<header><a href="./"><img src="mark.webp" width="32" height="32" alt="">BolKe Type</a></header>
<main>
<div class="stage" aria-hidden="true"><i>✦</i><i>✦</i><i>✦</i><div class="byte"><img src="byte.webp" alt=""><svg viewBox="0 0 100 100" fill="none" stroke="#73ffdb" stroke-width="2.3" stroke-linecap="round"><path d="M36 42q5-9 10 0 M64 42q5-9 10 0 M50 49q5 7 10 0"/></svg></div></div>
<p class="label">${label}</p>
<h1>${heading}</h1>
<p class="note">${note}</p>
<a class="home" href="./">Back to BolKe Type <span aria-hidden="true">→</span></a>
</main>
<footer>This note isn’t a receipt. Check Razorpay for payment status.<br>
<a href="mailto:bolketype@shahji.dev">Contact support</a> · <a href="refunds.html">Refunds</a></footer>
</body></html>`);
  }
}
