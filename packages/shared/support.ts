import * as z from 'zod';

// Public values only. These are bundled with both clients.
type SupportDestination = {
  sponsorApi?: boolean;
  checkoutMode?: 'simulation' | 'test';
  upi: string;
  payee: string;
  paymentPage: string;
  email: string;
  razorpay?: { custom: string; fixed: Record<number, string> };
};
declare const SITE_SUPPORT: Partial<SupportDestination>;
export const destination: SupportDestination = {
  upi: '',
  payee: '',
  paymentPage: '',
  email: '',
  ...(typeof SITE_SUPPORT === 'undefined' ? {} : SITE_SUPPORT),
};
export const gifts = [
  ['☕', 'Buy Byte a coffee', 71],
  ['🍕', 'Buy Byte a pizza', 299],
  ['❤️', 'Support development', 499],
  ['🚀', 'Sponsor the project', 1111],
] as const;
export const rupees = (n: number) => '₹' + n.toLocaleString('en-IN');
export function amount(raw: string) {
  return /^[1-9]\d{0,5}$/.test(raw) ? Number(raw) : 0;
}
export const topics = ['Feedback', 'Question', 'Custom request', 'Bug report'] as const;
export const sponsorMinimum = gifts[3][2];
export const sponsorName = z
  .string()
  .trim()
  .min(1)
  .max(48)
  .regex(/^[\p{L}\p{M}\p{N} .'’&_-]+$/u);
export function sponsorDraft(raw: string, amountPaid: number, consent: boolean) {
  const name = sponsorName.safeParse(raw);
  if (!consent || !name.success || !amount(String(amountPaid)) || amountPaid < sponsorMinimum) return;
  return {
    topic: 'Sponsor recognition' as const,
    message: [
      'After you verify my contribution, I agree to publish this name on the BolKe Type landing page:',
      name.data,
      '',
      'Contribution: ' + rupees(amountPaid),
      'Payment date: [add date]',
      'Payment reference: [add reference only]',
      '',
      'Please keep my payment details private.',
    ].join('\n'),
  };
}
export const contactSchema = z
  .object({ topic: z.enum([...topics, 'Sponsor recognition']), message: z.string().trim().min(1).max(500) })
  .strict();
export function contactURL(d: z.infer<typeof contactSchema>, email = destination.email) {
  const { topic, message } = contactSchema.parse(d);
  if (topic === 'Sponsor recognition' && !email) throw Error('Sponsor requests require private email.');
  const title = 'BolKe Type · ' + topic;
  if (email)
    return (
      'mailto:' + email + '?subject=' + encodeURIComponent(title) + '&body=' + encodeURIComponent(message)
    );
  return (
    'https://github.com/Shahji-01/BolkeType/issues/new?' + new URLSearchParams({ title, body: message })
  );
}
export function checkoutStatus(token: string) {
  if (!destination.checkoutMode) throw Error('Checkout is off');
  return 'http://127.0.0.1:48373/' + destination.checkoutMode + '/status?token=' + encodeURIComponent(token);
}
export function paymentTarget(n: number, config = destination, token = '') {
  if (!amount(String(n))) return;
  if (config.checkoutMode) {
    const url =
      'http://127.0.0.1:48373/' +
      config.checkoutMode +
      '#' +
      new URLSearchParams({ amount: String(n), token });
    return { kind: 'web' as const, url, razorpay: true, fixed: true };
  }
  if (config.razorpay) {
    const fixed = config.razorpay.fixed[n];
    return { kind: 'web' as const, url: fixed || config.razorpay.custom, razorpay: true, fixed: !!fixed };
  }
  if (config.upi && config.payee) {
    const params = new URLSearchParams({
      pa: config.upi,
      pn: config.payee,
      am: n.toFixed(2),
      cu: 'INR',
      tn: 'BolKe Type',
    });
    return { kind: 'upi' as const, url: 'upi://pay?' + params.toString().replaceAll('+', '%20') };
  }
  if (config.paymentPage.startsWith('https://')) return { kind: 'web' as const, url: config.paymentPage };
}
