import { useState } from 'react';
import { sponsorName, sponsorMinimum, rupees, paymentTarget } from './support';

export type Sponsor = string | { name: string; since: number };
const nameOf = (s: Sponsor) => (typeof s === 'string' ? s : s.name);
function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  return (parts.length > 1 ? [parts[0], parts[parts.length - 1]] : parts)
    .map((p) => Array.from(new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(p))[0]?.segment)
    .join('')
    .toUpperCase();
}
const reactions = [
  ['☕', 'Chai break? Coffee bhi chalegi!'],
  ['🍕', 'Last slice mera, please!'],
  ['♥', 'Dil jeet liya, yaar!'],
  ['♥', 'Arre wah! Apni team!'],
  ['✦', 'Tumhari marzi, boss!'],
];
export function GiftByte({ tier, large = false }: { tier: number; large?: boolean }) {
  const [clicks, tap] = useState(0);
  const [gift, line] = reactions[tier];
  const heart = tier === 2 || tier === 3;
  return (
    <div className={'gift-byte' + (large ? ' byte-large' : '')} data-tier={tier}>
      <button
        key={tier + '-' + clicks}
        type="button"
        aria-label="Make Byte celebrate"
        onClick={() => tap(clicks + 1)}
      >
        <img src="byte.webp" alt="" draggable="false" />
        <svg viewBox="0 0 32 27" aria-hidden="true">
          {heart ? (
            <path
              fill="#ff88b1"
              stroke="none"
              d="M8 16l-4-4Q3 7 8 10Q13 7 12 12ZM24 16l-4-4Q19 7 24 10Q29 7 28 12Z"
            />
          ) : (
            <path d="M5 13l3-3 3 3m10 0 3-3 3 3" />
          )}
          <path d="M14 17q2 2 4 0" />
        </svg>
        <span aria-hidden="true">{gift}</span>
        <i aria-hidden="true">✦</i>
      </button>
      <span key={line + clicks} lang="hi-Latn">
        {clicks % 2 ? 'High five, yaar!' : line}
      </span>
    </div>
  );
}

// Only published directory records can generate thank-you artwork.
async function artwork(sponsor: Sponsor, badge: boolean) {
  const canvas = document.createElement('canvas');
  const w = (canvas.width = badge ? 900 : 1200),
    h = (canvas.height = badge ? 900 : 630);
  const ctx = canvas.getContext('2d')!;
  const bg = ctx.createRadialGradient(w * 0.48, h * 1.25, 0, w * 0.48, h * 0.9, w * 0.89);
  bg.addColorStop(0, '#375bff');
  bg.addColorStop(0.56, '#161b58');
  bg.addColorStop(1, '#090a20');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 108; i++) {
    ctx.fillStyle = i % 4 ? '#a4bcfc77' : '#fff';
    ctx.fillRect((i * 1777) % w, (i * i * 121) % h, (i % 3) + 1, (i % 3) + 1);
  }
  ctx.strokeStyle = '#bccfff66';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(26, 26, w - 52, h - 52, 32);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  function text(s: string, y: number, size: number, color = 'white') {
    ctx.fillStyle = color;
    do {
      ctx.font = '600 ' + size-- + 'px Inter, system-ui';
    } while (ctx.measureText(s).width > w - 112 && size > 14);
    ctx.fillText(s, w / 2, h * y, w - 112);
  }
  text('BolKe Type', 0.14, 35);
  text('✦', 0.32, 92, '#ffda9b');
  text(nameOf(sponsor), 0.49, 78);
  text(
    badge ? 'PROJECT SPONSOR' : 'Thank you for supporting private voice typing.',
    0.66,
    badge ? 32 : 34,
    '#aaffdf',
  );
  text(
    typeof sponsor === 'string'
      ? 'Project sponsor · BolKe Type'
      : 'Project sponsor since ' + sponsor.since,
    0.85,
    25,
    '#d4dbff',
  );
  return new Promise<File>((resolve, reject) =>
    canvas.toBlob((blob) =>
      blob
        ? resolve(
            new File([blob], badge ? 'BolKe-Type-sponsor.png' : 'BolKe-Type-thanks.png', { type: 'image/png' }),
          )
        : reject(Error('PNG unavailable')),
    ),
  );
}
function Recognition({ record }: { record: Sponsor }) {
  const [notice, setNotice] = useState('');
  async function save(kind: 'badge' | 'card' | 'share') {
    try {
      const file = await artwork(record, kind === 'badge');
      if (kind === 'share' && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: 'BolKe Type sponsor' });
        return;
      }
      const link = document.createElement('a');
      link.download = file.name;
      link.href = URL.createObjectURL(file);
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(link.href), 30000);
      setNotice(
        kind === 'share'
          ? 'Sharing unavailable here. Downloaded the card to share yourself.'
          : 'PNG download started.',
      );
    } catch (e) {
      setNotice(
        e instanceof Error && e.name === 'AbortError'
          ? 'Sharing cancelled.'
          : 'Could not export this image. Please try another browser.',
      );
    }
  }
  return (
    <div className="sponsor-download">
      <strong>
        Thank you, <bdi>{nameOf(record)}</bdi>!
      </strong>
      <div>
        <button onClick={() => void save('badge')}>Download badge</button>
        <button onClick={() => void save('card')}>Save thank-you card</button>
        <button onClick={() => void save('share')}>Share card ↗</button>
      </div>
      <span role="status">{notice}</span>
    </div>
  );
}

type Props = {
  sponsors: readonly Sponsor[];
  name: string;
  anonymous: boolean;
  hide: (v: boolean) => void;
  setName: (s: string) => void;
  onChoose: () => void;
};
export function SponsorWall({ sponsors, name, setName, onChoose, anonymous, hide }: Props) {
  const [selected, select] = useState(-1);

  const valid = sponsorName.safeParse(name);
  const display = anonymous ? 'Anonymous' : valid.success ? valid.data : 'Your name here';
  const record = sponsors[selected];
  return (
    <section className="sponsor-wall" aria-labelledby="sponsor-title">
      <div className="sky-stars" aria-hidden="true">
        {Array.from({ length: 36 }, (_, i) => (
          <i
            key={i}
            style={{
              left: ((i * 73.7) % 100) + '%',
              top: ((i * i * 7.9) % 100) + '%',
              animationDelay: -(i % 7) * 0.65 + 's',
            }}
          />
        ))}
      </div>
      <div className="wall-layout">
        <div className="wall-intro">
          <div className="sky-tag">✦ &nbsp; The people behind Byte</div>
          <h3 id="sponsor-title">
            Built with code.
            <br />
            <em>Powered by you.</em>
          </h3>
          <p>
            Help keep voice typing free and independent. Sponsor once for {rupees(sponsorMinimum)} or more and
            get a place on the wall, a badge and a shareable thank-you card.
          </p>
          <GiftByte tier={3} large />
        </div>
        <div className="preview-editor">
          <div className="sky-pass">
            <div className="pass-top">
              <span>✦ &nbsp; Project sponsor</span>
              <span>Preview</span>
            </div>
            <div className="monogram" key={display === 'Your name here' ? 'empty' : initials(display)}>
              <span>{anonymous || !valid.success ? '✦' : initials(display)}</span>
            </div>
            <bdi>{display}</bdi>
            <small>{anonymous ? 'No public listing' : 'BolKe Type  ·  ' + new Date().getFullYear()}</small>
          </div>
          <label htmlFor="preview-alias">Preview your name on the wall</label>
          <input
            id="preview-alias"
            autoComplete="off"
            maxLength={48}
            placeholder="Your name or alias"
            disabled={anonymous}
            value={name}
            aria-invalid={!!name && !valid.success}
            onChange={(e) => setName(e.target.value)}
          />
          {name && !valid.success && (
            <small role="alert">Use letters, numbers, spaces or simple punctuation.</small>
          )}
          <label className="private-choice">
            <input
              type="checkbox"
              checked={anonymous}
              onChange={(e) => {
                hide(e.target.checked);
                setName('');
              }}
            />
            Stay anonymous
          </label>
          <button className="wall-action" onClick={onChoose}>
            {!paymentTarget(sponsorMinimum)
              ? 'Explore sponsorship'
              : anonymous
                ? 'Support anonymously'
                : 'Choose sponsorship'}{' '}
            <span>→</span>
          </button>
          <small>
            {paymentTarget(sponsorMinimum)
              ? 'Preview only. Publishing requires your consent and payment verification.'
              : 'Preview only. Contributions aren’t open yet. Your name stays private.'}
          </small>
        </div>
      </div>
      <div className="sky-directory">
        <h4>✦ &nbsp; Sponsor wall &nbsp; ✦</h4>
        {sponsors.length ? (
          <>
            <p>Choose a name to get its badge or thank-you card.</p>
            <ul>
              {sponsors.map((s, i) => (
                <li key={i}>
                  <button aria-pressed={i === selected} onClick={() => select(selected === i ? -1 : i)}>
                    <span aria-hidden="true">✦</span> <bdi>{nameOf(s)}</bdi>
                  </button>
                </li>
              ))}
            </ul>
            {record && <Recognition key={selected} record={record} />}
          </>
        ) : (
          <p>Our first verified sponsors will appear here.</p>
        )}
      </div>
    </section>
  );
}
