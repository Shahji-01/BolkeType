const guides = [
  [
    'microphone',
    'Setup',
    'Check your microphone',
    'Open Windows Settings → System → Sound → Input. Select your microphone and speak. If the meter stays still, check the physical mute switch. Under Privacy & security → Microphone, allow desktop apps to use the mic. Reopen Quick setup and check the input again.',
  ],
  [
    'models',
    'Setup',
    'Choose a Whisper model',
    'In Settings select local speech and download Small for a first test. Try Tiny or Base on a slower PC, or Medium if you have more memory. Once downloaded, local dictation works offline. If the model is unavailable, check your connection and free disk space, then retry.',
  ],
  [
    'keys',
    'Dictation',
    'Change push-to-talk shortcuts',
    'In Settings, select the shortcut field and press your new combination. Try a modifier with Space, a letter or a function key. Pick hold mode to record until release, or toggle to press once to start and again to stop. Save and test in Notepad. If another app uses those keys, choose a different combination.',
  ],
  [
    'insert',
    'Troubleshooting',
    'Recover missing text or fix paste',
    'Check the preview first. Click back into the destination and press Ctrl + Alt + Shift + V (default paste last). For automatic insertion, choose Auto on Home and keep the cursor in place. If paste still fails, try Studio → Personalize → Direct typing. Avoid password fields.',
  ],
  [
    'audio',
    'Troubleshooting',
    'No speech detected',
    'Check the selected microphone and wait for the listening indicator before speaking. Hold the shortcut through the last word. If Windows shows input but Byte hears nothing, try closing other recording apps and running Quick setup again.',
  ],
  [
    'speed',
    'Troubleshooting',
    'Reduce delay after speaking',
    'Switch from Accuracy to Fast on Home. Try a smaller local model. In Studio → Personalize, enable typing completed phrases while speaking for compatible Windows edit controls. Browser fields may wait until release. Cancelling leaves any text already inserted in place.',
  ],
  [
    'languages',
    'Dictation',
    'Switch between Hindi, English and Hinglish',
    'Choose Auto per phrase for language changes between sentences. Try Hinglish for mixed speech. In Smart mode, say “मिलना सोमवार नहीं मंगलवार को” and review the corrected day. Use Verbatim when the original wording matters.',
  ],
  [
    'companion',
    'Companions',
    'Meet Byte, Switch and Dot',
    'Choose Settings → General → Desktop companion and select Show. Drag to reposition, hold to speak and release to finish. Double-click to open the app. Under Settings → Byte, choose a voice and shortcuts for conversation.',
  ],
  [
    'ollama',
    'Companions',
    'Set up local chat and rewriting',
    'Install Ollama and download a compatible chat model. Start Ollama, then select the installed model in Settings → Byte. Try asking Byte to shorten a draft. For screen questions use a vision model. Whisper alone handles dictation.',
  ],
  [
    'privacy',
    'Privacy',
    'Keep dictation local',
    'Select local-only mode and a downloaded Whisper model. In Settings → Privacy, review history and retention. History starts at 30 days and transcripts are stored locally without separate encryption. Turn it off and clear old entries if you share your PC. Online searches still need the network.',
  ],
  [
    'providers',
    'Setup',
    'Use a cloud provider',
    'Open Providers and configure your own key and supported model. Allow cloud access only if you want the provider to process your audio or text. For a failed request, check the selected model, account limits and connection. Never put keys in public feedback.',
  ],
  [
    'studio',
    'Studio',
    'Find tools and personalize writing',
    'With the app focused, press Ctrl + K and find Studio. Use Personalize for spelling preferences and Vocabulary to review learned terms. Choose Developer mode for technical writing or Smart for spoken corrections. Review code before running it.',
  ],
];
export const libraryFiles = [
  'getting-started',
  'docs',
  'compare',
  'changelog',
  'about',
  'download',
  '404',
].map((k) => k + '.html');
const steps = [
  [
    'Install the Windows app',
    'Check the file against the <a href="download.html">published checksum</a>. Run the installer, open BolKe Type and start Quick setup. If Windows blocks installation, stop and check the release and publisher.',
  ],
  [
    'Make sure Byte can hear you',
    'Choose your microphone and speak a short sentence. Watch the input meter. If it stays still, <a href="docs.html#microphone">check microphone access</a>.',
  ],
  [
    'Download Whisper Small',
    'Select local speech in Settings and download Small once. Wait until it’s ready. You can now dictate offline without an API key. <a href="docs.html#models">Compare models</a>.',
  ],
  [
    'Try a line in Notepad',
    'Click a blank line. Hold <kbd>Ctrl + Shift + Space</kbd>, say “Let’s meet on Friday at three” and release. Keep Notepad focused while the text appears. <a href="docs.html#insert">Missing text?</a>',
  ],
];
const releases = [
  [
    '0.15.0',
    'Talk to Byte while you work',
    'Keep a hands-free conversation going across apps. Use a shortcut or say “end the conversation” to stop. Quiet questions get a boost before transcription.',
  ],
  [
    '0.14.0',
    'Two new desk buddies',
    'Choose Switch or Dot alongside Byte. Try live typing in supported Windows editors and teach Smart mode how you spell names.',
  ],
  [
    '0.13.0',
    'A quicker first recording',
    'Quick setup checks your microphone. Fast mode reuses language detection and Studio shows where time goes.',
  ],
  [
    '0.12.0',
    'More control over delivery',
    'Try direct typing, local writing profiles and automatic language selection per phrase.',
  ],
  [
    '0.11.1',
    'A way to give back',
    'Optional contributions and feedback joined the app and website. Core dictation stays free.',
  ],
  [
    '0.11.0',
    'Studio and Pocket',
    'Search voice notes, set app exclusions and transfer encrypted notes from your phone.',
  ],
  [
    '0.10.1',
    'Straight to the cursor',
    'New installations insert text automatically. Existing users keep their chosen settings.',
  ],
];
const compare = `<section class="calc" id="calculator"><div><small>Time calculator</small><h2>How much could you save?</h2>
${[
  ['words', 'Words per day', 0, 5000, 1000, 50],
  ['typing', 'Typing speed · words/min', 10, 150, 40, 5],
  ['speech', 'Dictation speed · words/min', 20, 200, 100, 5],
  ['review', 'Review minutes per day', 0, 60, 5, 1],
]
  .map(
    ([id, label, min, max, value, step]) =>
      `<label for="${id}">${label}<b>${value}</b></label><input id="${id}" type="range" min="${min}" max="${max}" value="${value}" step="${step}">`,
  )
  .join('')}</div>
<div class="estimate"><small>In a five-day week</small><output id="result" for="words typing speech review">50 min saved</output><p id="math">25 min typing vs 15 min dictating and reviewing per day.</p><button id="reset-speed">Reset example ↺</button></div></section>
<p class="fine">Illustration only. Adjust these example speeds to your own measurements. We divide words by each speed, add review time to dictation and multiply the difference by five. No input leaves this page.</p>
<h2>Three ways to dictate</h2>
<table><thead><tr><th>Tool</th><th>Best fit</th><th>What to consider</th></tr></thead><tbody>
<tr><th>BolKe Type</th><td>Local Windows dictation, Hinglish and custom shortcuts.</td><td>Free with no local word cap. Download a model first. Speed depends on your PC. Optional cloud services may charge.</td></tr>
<tr><th><a href="https://wisprflow.ai/pricing">Wispr Flow ↗</a></th><td>Dictation and a meeting notetaker in one plan.</td><td>Free with a weekly dictation allowance. Pro lists unlimited dictation at US$15 per person monthly.</td></tr>
<tr><th><a href="https://support.microsoft.com/en-us/accessibility/windows/use-voice-typing-to-talk-instead-of-type-on-your-pc">Windows voice typing ↗</a></th><td>Quick access with Windows + H, built into Windows.</td><td>Requires internet for voice typing. No separate dictation app to install.</td></tr></tbody></table>
<p class="fine">Checked 15 December 2026. Follow the product links for current plans and requirements.</p>`;
function portrait(name) {
  return (
    '<span class="face ' +
    name +
    '"><img alt="" src="' +
    name.toLowerCase() +
    '.webp" width="156" height="156"><svg viewBox="0 0 32 27" aria-hidden="true"><path d="M5 13l3-3 3 3m10 0 3-3 3 3M14 17q2 2 4 0"/></svg></span>'
  );
}
export async function writeLibrary(write, meta, root, version, installer, digest, bytes) {
  if (releases[0][0] !== version) throw Error('Update the web changelog for ' + version);
  const info = {
    'getting-started': [
      'Getting started',
      'Your first',
      'dictation.',
      'Go from a fresh install to your first line of text in four steps.',
      `<div class="progress"><progress max="4" value="0" aria-label="Setup"></progress><output id="done">0 of 4 complete</output></div>${steps.map(([h, p], i) => `<section class="step"><label><input type="checkbox"> 0${i + 1} &nbsp; ${h}</label><p>${p}</p></section>`).join('')}<p><a href="docs.html">Explore the full guide →</a></p>`,
    ],
    docs: [
      'Documentation',
      'How can',
      'we help?',
      'Find shortcuts, choose a model or fix a recording problem.',
      `<label class="search">Search documentation<input id="search" type="search" placeholder="Search topics" autocomplete="off"></label><p id="matches" role="status"></p>${guides.map(([id, tag, h, p]) => `<details id="${id}"><summary><small>${tag}</small>${h}</summary><p>${p}</p></details>`).join('')}<p>Still stuck? <a href="index.html#support">Ask a question →</a></p>`,
    ],
    compare: [
      'Compare voice typing',
      'Typing or',
      'talking?',
      'Compare BolKe Type, Wispr Flow and Windows voice typing. Estimate the difference with your own numbers.',
      compare,
    ],
    download: [
      'Download for Windows',
      'Ready when',
      'you are.',
      'Free voice typing for Windows x64. No account required.',
      `<section class="installer"><small>Version ${version} · Unsigned preview</small><h2>BolKe Type</h2><a class="primary" download id="install" href="${installer}">Download for Windows ↓</a><p>${Math.ceil(bytes / 1048576)} MiB installer · Windows x64</p><div hidden id="next" role="status">Download requested. When it finishes, verify the file below and <a href="getting-started.html">start setup →</a></div></section>
<h2>Before you install</h2><p>Have a microphone and internet ready for the first model download. Whisper Small adds about 485 MB. CPU processing works, and compatible NVIDIA hardware can speed it up.</p>
<details open><summary>Verify your download</summary><p>Open PowerShell in the download folder and run this command. Compare the full SHA-256 result with the value below. If they differ, don’t run the installer.</p><code>Get-FileHash -Algorithm SHA256 .\\${installer}</code><code id="digest">${digest}</code><a download href="${installer}.sha256">Save SHA-256 file ↓</a></details>
<details><summary>Windows shows a warning</summary><p>Check the release status above and the publisher in file properties. A matching checksum confirms file consistency only. If you cannot confirm the source, stop and ask for help.</p></details><p><a href="getting-started.html">Installation guide →</a> &nbsp; <a href="changelog.html">What’s new →</a></p>`,
    ],
    changelog: [
      'Changelog',
      'What’s',
      'new?',
      'Follow the Windows preview from automatic paste to live typing.',
      releases
        .map(
          ([v, h, p]) =>
            `<article><small>v${v}${v === version ? ' · Latest preview' : ''}</small><h2>${h}</h2><p>${p}</p></article>`,
        )
        .join(''),
    ],
    about: [
      'About',
      'Made for',
      'the way we speak.',
      'A Windows project for people who switch languages mid-sentence.',
      `<h2>“Kal ka meeting link bhej do.”</h2><p>That’s a perfectly ordinary message. Choosing a language before you say it can take longer than typing it. BolKe Type gives English, Hindi and Hinglish a place in the same workflow.</p><div class="gang">${['Byte', 'Switch', 'Dot'].map((n) => `<figure>${portrait(n)}<figcaption>${n}</figcaption></figure>`).join('')}</div><h2>Why keep it free?</h2><p>With local Whisper, your PC does the speech processing. There’s no per-word bill from us and no account needed. You decide whether to connect a paid service. <a href="privacy.html">Read about privacy →</a></p><h2>Help shape the next version</h2><p>Built by <a href="https://github.com/Shahji-01">Shahji-01</a>. Tell us which phrase tripped up the model or which editor needs attention. Use an invented example to protect your privacy.</p><a href="index.html#support">Send feedback or support development →</a>`,
    ],
    404: [
      '404 · Page missing',
      'Byte took a',
      'wrong turn.',
      '“Arre, yeh page kidhar gaya?” The address may have changed.',
      `<a class="primary" href="index.html">Back home →</a> &nbsp; <a href="docs.html">Search the docs</a>`,
    ],
  };
  if (!digest) {
    info.download = [
      'Release status', 'Windows beta', 'coming soon.',
      'The installer and its SHA-256 checksum will appear here once published.',
      '<section class="installer"><h2>Try dictation now</h2><p>See how BolKe Type formats your words before installing anything.</p><a class="primary" href="index.html#demo">Try the demo →</a></section>',
    ];
  }
  for (const [key, [label, headline, accent, desc, body]] of Object.entries(info)) {
    const path = key + '.html',
      title = label + ' · BolKe Type';

    const schema = {
      '@context': 'https://schema.org',
      '@type': key === 'docs' ? 'CollectionPage' : key === 'about' ? 'AboutPage' : 'WebPage',
      name: title,
      url: new URL(path, root).href,
      description: desc,
    };
    await write(
      path,
      `<!doctype html><html lang="en"><head><meta charset="utf-8">${key === '404' ? '<base href="./"><meta name="robots" content="noindex">' : meta(path, title, desc) + '<script type="application/ld+json">' + JSON.stringify(schema) + '</script>'}<title>${title}</title><meta name="description" content="${desc}"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="icon" href="mark.webp"><link rel="stylesheet" href="library.css"><script defer src="library.js"></script></head>
<body id="top" class="page-${key}"><a href="#content" class="skip">Skip to content</a><header><!-- sitebar -->
<div class="intro"><div><small>${label}</small><h1>${headline} <em>${accent}</em></h1><p>${desc}</p></div><div class="orbit">${portrait('Byte')}</div></div></header>
<main id="content">${body}</main><!-- sitefoot --></body></html>`,
    );
  }
}
