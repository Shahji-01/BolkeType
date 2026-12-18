import { useState, useRef, useEffect } from 'react';
import { SponsorWall, GiftByte, type Sponsor } from './SponsorWall';
import {
  amount,
  gifts,
  rupees,
  topics,
  contactURL,
  destination,
  paymentTarget,
  checkoutStatus,
  sponsorMinimum,
  sponsorDraft,
  sponsorName,
} from './support';

function SponsorRequest({
  desktop,
  value,
  name,
  setName,
}: {
  desktop: boolean;
  value: number;
  name: string;
  setName: (s: string) => void;
}) {
  const [approvedName, approve] = useState<string | null>(null);
  const consent = approvedName === name;
  const [status, setStatus] = useState('');
  const draft = sponsorDraft(name, value, consent);
  const invalid = !!name && !sponsorName.safeParse(name).success;
  async function request() {
    if (!draft || !destination.email) return;
    try {
      if (desktop) await window.gupshup.request('support.contact', draft);
      else window.location.href = contactURL(draft);
      setStatus('Add the date and payment reference in your email app, then send the request for review.');
    } catch {
      setStatus('Could not open your email app. Contact ' + destination.email + ' privately.');
    }
  }
  return (
    <div className="sponsor-request">
      <strong>Get your name on the landing page</strong>
      <small>
        One-time contributions of {rupees(sponsorMinimum)} or more qualify. We’ll check the payment before
        publishing your chosen name. You can also stay anonymous.
      </small>
      {destination.email ? (
        <details>
          <summary>Already paid? Request a listing</summary>
          <label>
            Public name or alias
            <input
              maxLength={48}
              value={name}
              aria-invalid={invalid}
              onChange={(e) => {
                setName(e.target.value);
                approve(null);
                setStatus('');
              }}
            />
          </label>
          {invalid && (
            <small role="alert">Use a name with letters, numbers, spaces or simple punctuation.</small>
          )}
          <label className="sponsor-opt">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => {
                approve(e.target.checked ? name : null);
                setStatus('');
              }}
            />
            I agree to show this name publicly on the landing page.
          </label>
          <small>
            Write from your checkout email and include the payment date and payment ID. Never include a PIN,
            OTP or bank details. Email {destination.email} to change or remove your name.
          </small>
          <button type="button" className="support-action" disabled={!draft} onClick={() => void request()}>
            Review private email ↗
          </button>
          <small role="status">{status}</small>
        </details>
      ) : (
        <small>Private listing requests aren’t open yet. Keep payment details out of public issues.</small>
      )}
    </div>
  );
}

export function SupportPanel({
  desktop = false,
  sponsors = [],
}: {
  desktop?: boolean;
  sponsors?: readonly Sponsor[];
}) {
  const [name, setName] = useState('');
  const [anonymous, hide] = useState(false);
  const [previewRevision, revise] = useState(0);
  const giftsBox = useRef<HTMLElement>(null);
  const [pick, choose] = useState<number>(0),
    [custom, edit] = useState(''),
    [qr, show] = useState(''),
    [error, fail] = useState('');
  const [topic, select] = useState<(typeof topics)[number]>('Feedback'),
    [message, write] = useState(''),
    [notice, tell] = useState('');
  const direct =
    !desktop &&
    ['https://bolketype.shahji.dev', 'https://bolketype.pages.dev'].includes(window.location.origin);
  const [reply, setReply] = useState('');
  const [senderName, setSenderName] = useState('');
  const [sending, setSending] = useState(false);
  const delivery = useRef<{ id: string; content: string } | null>(null);
  const trap = useRef<HTMLInputElement>(null);
  const customCheckout =
    direct && !!destination.sponsorApi && !!destination.razorpay && !destination.checkoutMode && pick < 0;
  const [opening, setOpening] = useState(false);
  const n = pick < 0 ? (customCheckout && amount(custom) > 100000 ? 0 : amount(custom)) : gifts[pick][2];
  const target = paymentTarget(n);
  const mode = destination.checkoutMode;
  const [attempt, track] = useState<{ token: string; amount: number }>();
  const [receipt, report] = useState('');
  useEffect(() => {
    if (!attempt) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const started = Date.now();
    const { token, amount } = attempt;
    const poll = async () => {
      try {
        const status = desktop
          ? await window.gupshup.request<{ state: string; amount: number; simulated: boolean }>(
              'support.status',
              { token },
            )
          : await (await fetch(checkoutStatus(token), { signal: AbortSignal.timeout(4000) })).json();
        if (stopped) return;
        if (status.state !== 'waiting') {
          if (status.amount !== amount * 100 || status.simulated !== (mode === 'simulation')) throw Error();
          if (['verified', 'failed', 'cancelled'].includes(status.state)) {
            report(
              (status.simulated ? 'Simulation' : 'Test payment') +
                ' · ' +
                rupees(amount) +
                ' · ' +
                status.state,
            );
            track(undefined);
            return;
          }
          report(
            status.state === 'checking' ? 'Verifying payment…' : 'Waiting for checkout · ' + rupees(amount),
          );
        }
      } catch {
        if (!stopped) report('Cannot reach the local checkout. Check the payment tab before trying again.');
      }
      if (stopped) return;
      if (Date.now() - started > 300000) {
        report('Check the checkout tab for the latest status before paying again.');
        track(undefined);
      } else timer = setTimeout(poll, 1500);
    };
    void poll();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [attempt, desktop, mode]);
  const [copied, setCopied] = useState(false);
  function change(i: number) {
    setCopied(false);
    choose(i);
    show('');
    fail('');
  }
  async function support() {
    if (!target || opening) return;
    fail('');
    try {
      if (customCheckout) {
        setOpening(true);
        try {
          const res = await fetch('/api/custom-payment', {
            method: 'POST',
            redirect: 'error',
            credentials: 'omit',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ rupees: custom }),
            signal: AbortSignal.timeout(12000),
          });
          if (res.status === 429) {
            fail('Too many checkout attempts. Please try again later.');
            return;
          }
          if (!res.ok) throw Error();
          const { url } = await res.json();
          if (typeof url !== 'string' || !/^https:\/\/rzp\.io\/(?:i|l|rpl|rzp)\/[a-zA-Z0-9_-]+$/.test(url))
            throw Error();
          window.location.assign(url);
        } finally {
          setOpening(false);
        }
        return;
      }
      if (mode) {
        const token = crypto.randomUUID();
        const url = paymentTarget(n, destination, token)!.url;
        if (desktop) await window.gupshup.request('support.payment', { amount: n, token });
        else window.open(url, '_blank', 'noopener,noreferrer');
        report('Waiting for checkout · ' + rupees(n));
        track({ token, amount: n });
      } else if (target.kind === 'upi') {
        const qr = await import('qrcode');
        const image = await qr.toDataURL(target.url, { width: 300 });
        show(target.url + '|' + image);
      } else if (desktop) await window.gupshup.request('support.payment', { amount: n });
      else window.open(target.url, '_blank', 'noopener,noreferrer');
    } catch {
      fail('Could not open payment details. Please try again.');
    }
  }
  async function contact() {
    const draft = { topic, message };
    if (direct) {
      if (sending || !message.trim()) return;
      if (
        !/^(?!.*\.\.)[a-zA-Z0-9_%+-][a-zA-Z0-9._%+-]{0,63}(?<!\.)@(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,63}$/.test(
          reply.trim(),
        )
      ) {
        tell('Enter a valid reply email, including the domain ending.');
        return;
      }
      setSending(true);
      tell('');
      try {
        const submission = { ...draft, reply: reply.trim(), name: senderName.trim() };
        const content = JSON.stringify(submission);
        if (delivery.current?.content !== content) delivery.current = { content, id: crypto.randomUUID() };
        const result = await fetch('/api/feedback', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'omit',
          redirect: 'error',
          signal: AbortSignal.timeout(12000),
          body: JSON.stringify({ ...submission, id: delivery.current.id, website: trap.current?.value }),
        });
        if (result.status === 429) {
          tell('Message limit reached. Please try later or email bolketype@shahji.dev.');
          return;
        }
        if (result.status === 400) {
          tell('Check your name, reply email and message, then try again.');
          return;
        }
        if (!result.ok || !(await result.json()).received) throw Error();
        delivery.current = null;
        write('');
        setReply('');
        setSenderName('');
        tell('Message received. Thank you for contacting BolKe Type.');
      } catch {
        tell(
          'Delivery couldn’t be confirmed. Retry here or email bolketype@shahji.dev. Your draft is still here.',
        );
      } finally {
        setSending(false);
      }
      return;
    }
    try {
      if (desktop) await window.gupshup.request('support.contact', draft);
      else window.open(contactURL(draft), '_blank', 'noopener,noreferrer');
      tell(
        'Review your draft in ' +
          (destination.email ? 'your email app' : 'GitHub') +
          '. You decide when to send it.',
      );
    } catch {
      tell('Could not open your draft. Use Copy message to keep a copy.');
    }
  }
  const ready = !!paymentTarget(1);
  return (
    <div className="byte-support">
      {!desktop && (
        <SponsorWall
          sponsors={sponsors}
          name={name}
          setName={(next) => {
            setName(next);
            revise((revision) => revision + 1);
          }}
          anonymous={anonymous}
          hide={hide}
          onChoose={() => {
            change(3);
            const box = giftsBox.current!;
            box.querySelectorAll<HTMLButtonElement>('.gift-list button')[3]?.focus({ preventScroll: true });
            box.scrollIntoView({
              block: 'center',
              behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
            });
          }}
        />
      )}
      <section ref={giftsBox} className="support-box support-gifts">
        <div className="support-top">
          <div>
            <span className="support-kicker">Optional · one time</span>
            <h3>Support the developer</h3>
          </div>
          {desktop && <img width="68" height="68" alt="" src="byte.png" />}
        </div>
        <p>BolKe Type is free. If Byte saved you some typing, you can chip in toward development.</p>
        <div role="group" aria-label="Choose a contribution" className="gift-list">
          {gifts.map(([icon, title, price], i) => (
            <button
              key={title}
              type="button"
              disabled={opening}
              aria-pressed={pick === i}
              onClick={() => change(i)}
            >
              <span aria-hidden="true">{icon}</span>
              <span className="gift-title">
                {title}
                {price === sponsorMinimum && <small>Optional name on the landing page</small>}
              </span>
              <strong>{rupees(price)}</strong>
            </button>
          ))}
          <button type="button" disabled={opening} aria-pressed={pick < 0} onClick={() => change(-1)}>
            <span aria-hidden="true">₹</span>Custom amount
            <strong>
              {amount(custom) && !(direct && amount(custom) > 100000) ? rupees(amount(custom)) : 'Choose'}
            </strong>
          </button>
        </div>
        {!desktop && <GiftByte key={pick} tier={n >= sponsorMinimum ? 3 : pick < 0 ? 4 : pick} />}
        {pick < 0 && (
          <label>
            Amount in whole rupees
            <input
              autoFocus
              inputMode="numeric"
              disabled={opening}
              value={custom}
              placeholder="Enter amount"
              onChange={(e) => {
                edit(e.target.value);
                change(-1);
              }}
              aria-invalid={!!custom && !n}
            />
          </label>
        )}
        {pick < 0 && !n && (
          <small>Enter a whole number from ₹1 to {customCheckout ? '₹1,00,000' : '₹9,99,999'}.</small>
        )}
        {ready ? (
          <>
            <button
              type="button"
              className="support-action"
              disabled={!target || !!attempt || opening}
              onClick={() => void support()}
            >
              {opening
                ? 'Opening Razorpay…'
                : mode === 'simulation'
                  ? 'Simulate checkout ↗'
                  : mode === 'test'
                    ? 'Razorpay Test Mode ↗'
                    : destination.razorpay
                      ? 'Continue to Razorpay ↗'
                      : target?.kind === 'upi'
                        ? 'Show UPI QR'
                        : 'Open payment page'}
              {n ? ' · ' + rupees(n) : ''}
            </button>
            {mode && (
              <div className="razorpay-info">
                <small role="status">
                  {receipt ||
                    (mode === 'simulation'
                      ? 'Local simulation. No real payment.'
                      : 'Razorpay Test Mode. No real payment.')}
                </small>
                {attempt && (
                  <button
                    type="button"
                    onClick={() => {
                      track(undefined);
                      report('Tracking stopped. Check the checkout tab for payment status.');
                    }}
                  >
                    Stop tracking
                  </button>
                )}
              </div>
            )}
            {!mode && target?.kind === 'web' && target.razorpay && (
              <div className="razorpay-info">
                <small>
                  {target.fixed || customCheckout ? 'Check the amount of ' : 'Enter '}
                  {rupees(n)} on Razorpay. Review the recipient before paying. Your name stays private unless
                  you request a sponsor listing. We may email you about your contribution at the address used
                  at checkout.
                </small>
                {!target.fixed && !customCheckout && (
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(String(n));
                        setCopied(true);
                        fail('');
                      } catch {
                        fail('Enter the amount manually on Razorpay.');
                      }
                    }}
                  >
                    {copied ? 'Copied' : 'Copy amount'}
                  </button>
                )}
              </div>
            )}
            {target?.kind === 'web' && !target.razorpay && (
              <small>Enter {rupees(n)} on the payment page. Check the amount before confirming.</small>
            )}
            {target?.kind === 'upi' && qr.startsWith(target.url + '|') && (
              <div className="support-qr">
                <img src={qr.split('|')[1]} alt={'UPI QR for ' + rupees(n)} />
                <small>
                  Check {destination.payee} · {destination.upi} and {rupees(n)} before approving in your UPI
                  app.
                </small>
                {!desktop && <a href={target.url}>Open UPI app</a>}
              </div>
            )}
          </>
        ) : (
          <small role="status">Contributions aren’t open yet. You can still help by sharing feedback.</small>
        )}
        {!desktop && (
          <small>
            One-time support. No subscription or physical delivery.{' '}
            <a href="refunds.html">Refunds and cancellations</a>
          </small>
        )}
        {error && <small role="alert">{error}</small>}
        {n >= sponsorMinimum &&
          (anonymous ? (
            <div className="sponsor-request">Anonymous support · Your name stays off the wall.</div>
          ) : (
            <SponsorRequest
              key={n + '-' + previewRevision}
              name={name}
              setName={setName}
              value={n}
              desktop={desktop}
            />
          ))}
      </section>
      <section className="support-box">
        <span className="support-kicker">Get in touch</span>
        <h3>Need something custom?</h3>
        <p>Ask a question, suggest an improvement, or describe a workflow you’d like Byte to handle.</p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void contact();
          }}
        >
          <label>
            Topic
            <select
              disabled={sending}
              value={topic}
              onChange={(e) => {
                select(e.target.value as typeof topic);
                tell('');
              }}
            >
              {topics.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          {direct && (
            <>
              <label>
                Your name (optional)
                <input
                  type="text"
                  autoComplete="name"
                  maxLength={80}
                  disabled={sending}
                  value={senderName}
                  onChange={(e) => {
                    setSenderName(e.target.value);
                    tell('');
                  }}
                />
              </label>
              <label>
                Reply email
                <input
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="you@example.com"
                  maxLength={254}
                  disabled={sending}
                  value={reply}
                  onChange={(e) => {
                    setReply(e.target.value);
                    tell('');
                  }}
                />
              </label>
              <input ref={trap} type="hidden" name="website" />
            </>
          )}
          <label>
            Your message
            <textarea
              disabled={sending}
              rows={5}
              maxLength={500}
              value={message}
              required
              placeholder={
                topic === 'Custom request'
                  ? 'Which app do you use? What would you like to automate?'
                  : topic === 'Bug report'
                    ? 'What happened? What did you expect?'
                    : 'What’s on your mind?'
              }
              onChange={(e) => {
                write(e.target.value);
                tell('');
              }}
            />
          </label>
          <small>
            {message.length}/500 ·{' '}
            {direct
              ? 'We save your message and contact details in our private inbox and email a copy to support via Brevo.'
              : destination.email
                ? 'Opens your email app for review.'
                : 'Opens a draft on GitHub. Posted issues may be public.'}{' '}
            Leave out sensitive data, transcripts and keys.
          </small>
          <div className="support-actions">
            <button className="support-action" disabled={sending || !message.trim()}>
              {direct
                ? sending
                  ? 'Sending…'
                  : 'Send message'
                : destination.email
                  ? 'Review email ↗'
                  : 'Review on GitHub ↗'}
            </button>
            <button
              type="button"
              disabled={!message.trim()}
              onClick={async () => {
                try {
                  if (desktop) await window.gupshup.request('clipboard.copy', { text: message });
                  else await navigator.clipboard.writeText(message);
                  tell('Message copied.');
                } catch {
                  tell('Select the message and copy it manually.');
                }
              }}
            >
              Copy message
            </button>
          </div>
          <small role="status">{notice}</small>
        </form>
      </section>
    </div>
  );
}
