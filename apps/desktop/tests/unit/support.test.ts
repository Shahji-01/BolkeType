import { expect, it } from 'vitest';
import {
  amount,
  gifts,
  contactURL,
  contactSchema,
  paymentTarget,
  sponsorDraft,
} from '../../../../packages/shared/support';
it('requires consent and keeps sponsorship requests out of public issues', () => {
  expect(sponsorDraft('Asha', 1110, true)).toBeUndefined();
  expect(sponsorDraft('Asha', 1111, false)).toBeUndefined();
  expect(sponsorDraft('name@example.org', 1111, true)).toBeUndefined();
  expect(sponsorDraft(' ', 1111, true)).toBeUndefined();
  const draft = sponsorDraft('आशा', 1111, true)!;
  expect(() => contactURL(draft, '')).toThrow();
  const url = new URL(contactURL(draft, 'owner@example.org'));
  expect(url.protocol).toBe('mailto:');
  expect(url.searchParams.get('body')).toContain('आशा');
  expect(sponsorDraft('Byte & Co', 2000, true)?.message).toContain('₹2,000');
});
it('offers optional one-time amounts in rupees', () => {
  expect(gifts.map((g) => g[2])).toEqual([71, 299, 499, 1111]);
  for (const input of ['0', '1.9', '-2', '12e2', '', ' ', '1000000']) expect(amount(input)).toBe(0);
  expect(amount('123')).toBe(123);
});
it('requires an explicit support destination and generates UPI data locally', () => {
  const cfg = { upi: '', payee: '', paymentPage: '', email: '' };
  expect(paymentTarget(71, cfg)).toBeUndefined();
  expect(paymentTarget(71, { ...cfg, paymentPage: 'javascript:alert(0)' })).toBeUndefined();
  const target = paymentTarget(71, { ...cfg, upi: 'example@test', payee: 'Byte & Co' });
  const u = new URL(target!.url);
  expect(u.protocol).toBe('upi:');
  expect(u.searchParams.get('pn')).toBe('Byte & Co');
  expect(u.searchParams.get('am')).toBe('71.00');
  expect(u.searchParams.get('cu')).toBe('INR');
});
it('keeps external draft destinations fixed and messages encoded', () => {
  const data = { topic: 'Question' as const, message: 'Hello & हिन्दी? #2' };
  const url = new URL(contactURL(data, ''));
  expect(url.origin).toBe('https://github.com');
  expect(url.searchParams.get('body')).toBe(data.message);
  expect(new URL(contactURL(data, 'example@example.org')).searchParams.get('body')).toBe(data.message);
  expect(contactSchema.safeParse({ ...data, url: 'https://example.com' }).success).toBe(false);
  expect(contactSchema.safeParse({ ...data, message: ' ' }).success).toBe(false);
});
