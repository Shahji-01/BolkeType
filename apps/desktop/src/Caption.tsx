import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { AppEvent } from '../../../packages/shared/contracts';

type Data = Extract<AppEvent, { type: 'byte.caption' }>;
export function Caption() {
  const [data, set] = useState<Data>();
  const [time, tick] = useState(Date.now);
  const paragraph = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    const off = window.gupshup.subscribe((event) => {
      if (event.type === 'byte.caption') {
        set(event);
        tick(Date.now());
      }
    });
    void window.gupshup.request('caption.ready');
    return off;
  }, []);
  useEffect(() => {
    if (!data?.start || data.duration <= 1) return;
    const timer = setInterval(() => {
      tick(Date.now());
      if (Date.now() >= data.start + data.duration) clearInterval(timer);
    }, 55);
    return () => clearInterval(timer);
  }, [data]);
  const words = data?.text.trim().split(/\s+/) ?? [];
  const progress = data?.start ? Math.max(0, (time - data.start) / data.duration) : 0;
  const count =
    data?.duration === 1 || window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ? words.length
      : Math.min(words.length, 4 + Math.floor(progress * words.length));
  useLayoutEffect(() => {
    const p = paragraph.current;
    if (p) p.scrollTop = p.scrollHeight;
  }, [count]);
  if (!data) return null;
  return (
    <div className="byte-caption" data-left={data.left}>
      <div role="status">
        <p ref={paragraph}>
          {words.slice(0, count).join(' ')}
          {count < words.length && <i />}
        </p>
      </div>
    </div>
  );
}
