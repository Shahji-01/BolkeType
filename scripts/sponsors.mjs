// Operator-only tool. Do not pass supporter information in shell arguments.
import { createInterface } from 'node:readline/promises';
import { ledger, listings, razorpay } from '../services/contributions/ledger.mjs';

import { operator } from '../services/contributions/d1.mjs';
import { queueEvent } from '../services/contributions/contribution-mail.mjs';
const input = createInterface({ input: process.stdin, output: process.stdout });
const ask = async (prompt) => (await input.question(prompt + ' ')).trim();
try {
  const db = operator(process.env);
  const action = process.argv[2];
  if (action === 'list') {
    console.table(await listings(db));
  } else if (['approve', 'remove', 'verify', 'status'].includes(action)) {
    const id = await ask('Razorpay payment ID from the private request');
    const lookup = ['remove', 'status'].includes(action) ? undefined : razorpay(process.env);
    const store = ledger(db, lookup, (kind, item) => queueEvent(process.env, db, kind, item));
    if (action === 'status') {
      console.log(await store.status(id));
    } else if (action === 'remove') {
      console.log((await store.remove(id)) ? 'Listing removed.' : 'No listing found.');
    } else {
      const rupees = Number(await ask('Exact whole INR amount'));
      if (action === 'verify') {
        const state = await store.verify(id, rupees * 100);
        console.log(state);
      } else {
        const name = await ask('Consented public alias');
        const email = await ask('Verified sender email from the request');
        const consent =
          (await ask('Did this payer explicitly approve that exact public name? Type yes')) === 'yes';
        const pageConfirmed =
          (await ask('Did you confirm the BolKe Type page and absence of disputes in Razorpay? Type yes')) ===
          'yes';
        await store.approve({ id, name, email, rupees, consent, pageConfirmed });
        console.log('Approved. Reload the public sponsor wall to confirm.');
      }
    }
  } else throw Error('Choose list, status, verify, approve or remove.');
} catch (error) {
  console.error('Operation failed.', error.message);
  process.exitCode = 1;
} finally {
  input.close();
}
