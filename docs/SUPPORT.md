# Support setup

The desktop app and site read the same public configuration from [support.ts](../packages/shared/support.ts). Values are included in the distributed JavaScript. Never put payment secrets or API keys here.

## Get in Touch alerts for the owner

Use the existing [Brevo Free account](https://help.brevo.com/hc/en-us/articles/208589409-About-Brevo-s-pricing-plans). Confirm transactional sending is active, verify your sender in Brevo and create a dedicated API key under SMTP & API → API Keys. In Cloudflare Pages, open bolketype → Settings → Variables and Secrets → Production. Set these server-side secrets and deploy the updated code.

- `BREVO_API_KEY` holds the Brevo API key. SMTP credentials are incompatible.
- `SUPPORT_ALERT_EMAIL` holds the support Gmail address that receives messages.
- `SUPPORT_ALERT_FROM` holds the verified sender email address without a display name.

Submit a fresh test message using a second address you control. In the private dashboard, open Inbox and check for “Accepted by Brevo”. Check Gmail and Brevo transactional logs separately. The plain-text email contains the complete message, optional name, reply email, topic, UTC time and dashboard link. Click Reply in Gmail and check that the recipient matches the visitor address before sending. Visitors cannot set the support destination or sender. Treat visitor addresses and message content as unverified. When handling deletion requests, check D1, Brevo and Gmail. Remove the API key and redeploy to disable alerts.

The Worker creates the delivery table automatically. The hourly reconciliation workflow retries up to four queued alerts per call for up to 48 hours, skipping resolved and deleted messages. The Worker reserves up to 300 distinct messages per rolling 24 hours. Other use of the same Brevo account also consumes quota. HTTP 429 and server errors trigger retries. Check Brevo logs for unconfirmed sends before responding through the dashboard. A timeout may occur after an email has already been accepted, so these sends are held for manual review.

## Branded customer and sponsor emails

Open **Inbox → Branded reply** to fill in a visitor’s name and address, or **Inbox → Write email** for a new message. Select a support reply, thank-you, sponsor permission, sponsor publication or refund update. Verify the recipient and the facts before choosing **Review email → Confirm and send**. The review displays the text version. Brevo sends both HTML and plain text. The dashboard shares the daily alert budget, retains delivery metadata only and never automatically sends customer messages.

Check that `SUPPORT_ALERT_FROM` can receive replies through your mailbox or forwarding rule. Domain authentication alone does not set up incoming mail. Gmail’s native Reply uses your own Gmail formatting. Razorpay issues its own receipts. The email controls do not change payments or sponsor listings.

## Automatic contribution emails

Only enable this on a Razorpay account dedicated to BolKe Type. All INR payments on the account are in scope. Confirm that mail to the verified sender reaches your support inbox. In the private dashboard, choose **Activity → Enable automation** and confirm. This records the activation time in D1. No additional API key, migration command or paid worker is needed.

- New verified contributions trigger a thank-you with the exact amount and a separate private owner notification. At ₹1,111 or above, the thank-you includes an optional invitation to approve an exact display name. The owner message shows a shortened reference for dashboard search.
- Confirm consent, payer email and project details manually before approving a name. Approval queues one publication email per payment, including approvals via the operator CLI. CLI jobs wait for the next processing cycle. Renames do not trigger another announcement. Customer support replies remain manual.
- Each processed Razorpay refund has a separate confirmation, including partial refunds. A dispute alone never generates a refund email. The application does not issue refunds.
- Captures and refunds use provider creation time. Events created before activation or more than 48 hours ago are skipped. Signed webhooks start delivery immediately. Hourly reconciliation recovers recent missed events and drains pending batches. **Process pending emails** handles up to three eligible jobs per click. Disabling cancels pending jobs. In-flight requests may still complete.
- Activity shows the last 30 jobs. Accepted means Brevo acknowledged the send. Check Brevo logs for delivery and unconfirmed outcomes before manually following up. Missing addresses, invalidated listings and blocked captures are skipped. Temporary failures and exhausted quotas wait for another cycle. The 300-message rolling budget is shared with support alerts and manual sends. Other Brevo usage reduces account availability.
- Only pending lookup details are encrypted using a key derived from the Razorpay API secret. Drain pending jobs before rotating this secret. Finished jobs discard the payload. Reference hashes and status expire after 90 days. No payer address is saved by the queue.

## Razorpay for Windows and the website

For Cloudflare Pages production use [the live operations guide](CONTRIBUTIONS.md). The local simulation, packaged app and GitHub Pages builds use the separate settings below.

### Automatic amounts and verification for local previews

Use Node 24. The order service binds only to 127.0.0.1 on port 48373. The Payment Page integration below is independent of this service.

1. Run `npm.cmd run checkout:simulate` in a terminal. For the actual sandbox, stop the simulator first. Store only Test Mode credentials in the ignored file `.local/razorpay.env`, one assignment per line for `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`. Never send these values to a client or commit them. Run `npm.cmd run checkout:test`. Live keys are rejected.
2. In another PowerShell terminal set `$env:BOLKE_LOCAL_CHECKOUT='simulation'` or `$env:BOLKE_LOCAL_CHECKOUT='test'` to match the running service. Leave hosted payment variables unset. Run `npm.cmd run dev` for desktop. For the website run `npm.cmd run site:build` with the existing local release artifacts and serve `release/website` through a local HTTP server. Never distribute a loopback preview. Clear the variable and rebuild for normal use.
3. Choose a tier or custom INR amount. Checkout creates one order in paise per attempt. Test Mode uses [Razorpay Standard Checkout](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/). The original panel checks the result for five minutes. Closing the payment tab before the confirmation reaches the server can leave a payment unconfirmed. Check the dashboard before retrying.
4. The service compares the signed callback against the stored order ID and independently fetches payment details. Verification requires matching IDs, amount, INR and captured status. Pending signed payments are rechecked every eight seconds for up to a day while the service runs. Simulation and sandbox use separate SQLite files under `.local`. Test results never authorize a public sponsor listing.

Run `npm.cmd run checkout:check` for offline processor tests. The Cloudflare Pages integration uses hosted pages and its own webhook. The loopback service is for local testing only.

### Hosted Payment Page option

Checkout stays disabled when the public payment variables are unset. To enable Razorpay later, create a reusable INR [Razorpay Payment Page](https://razorpay.com/docs/payments/payment-pages/create/) with **Customer Decides Amount**. Set the following public build variables in the same environment for both builds.

| Variable | Public value |
| --- | --- |
| `SITE_RAZORPAY_PAGE` | Flexible payment page URL for custom amounts and tiers without a dedicated page |
| `SITE_SUPPORT_EMAIL` | Public contact mailbox for sponsor requests |
| `SITE_RAZORPAY_71`, `SITE_RAZORPAY_299`, `SITE_RAZORPAY_499`, `SITE_RAZORPAY_1111` | Optional distinct fixed-price pages for the matching INR amounts |

Use links on `rzp.io/l/`, `rzp.io/rzp/` or `pages.razorpay.com` without query parameters. Leave `SITE_CHECKOUT`, `SITE_UPI` and `SITE_PAYEE` unset. For a signed release use the corresponding GitHub environment variables. Rebuild with `npm.cmd run build` and `npm.cmd run site:build`. Repackage the desktop app for distribution.

The Windows app opens the system browser. The website opens a new tab. On the flexible page the supporter enters the INR amount manually and can copy it from the panel. Confirm each fixed page shows its intended amount and recipient before distributing. No supporter name, transcript or email is appended to the URL. Opening checkout does not confirm payment. Verify the captured payment and amount in the Razorpay dashboard before approving a sponsor listing.

For local browser checks run `node scripts/test-sponsors.mjs`. For the Electron test only, build with `SITE_RAZORPAY_PAGE=https://rzp.io/l/test-only`, `SITE_RAZORPAY_71=https://rzp.io/rzp/coffee-test` and `SITE_SUPPORT_EMAIL=support@example.org`. Run `npm.cmd run test:e2e -- razorpay.spec.ts` in that environment. Both tests intercept external links. Clear the test variables and rebuild before packaging. Never distribute the fixture build.

## Other contribution options

For the website only, the build can override the shared configuration with public environment variables. Supply `SITE_SUPPORT_EMAIL` and either both `SITE_UPI` and `SITE_PAYEE`, or a single `SITE_CHECKOUT` HTTPS URL. An email alone enables contact while keeping payments off. If all variables are blank, the shared defaults apply. Use GitHub Actions variables for the signed release workflow. These values appear in the browser bundle and must be safe to publish.

Rebuild the website after changes. In the preview, check the destination name, currency and amount before sharing a QR code. A hosted checkout may require the payer to enter the amount manually. Confirm that the private listing draft opens with the intended recipient. Never test with a real transfer unless separately authorized.

The default configuration leaves payment disabled. The suggested amounts are ₹71, ₹299, ₹499 and ₹1,111. Custom amounts accept whole rupees from ₹1 through ₹9,99,999. Payment services may set lower limits.

- To show a local UPI QR, set both `upi` and `payee` to the intended public ID and payee name. The user scans the code and reviews the recipient and amount in their payment app.
- Alternatively set `paymentPage` to a trusted HTTPS checkout URL that allows the payer to enter an amount. The selected amount is a suggestion. The user enters it on the payment page. UPI takes precedence when both are configured.
- The app does not collect payment credentials or track payment status. It never marks a contribution as paid.

## Contact

### Sponsor recognition

Contributions of ₹1,111 or more, including custom amounts, qualify for an optional landing-page credit. Configure the public support email and destination for the intended build before inviting sponsors. The email button opens a draft only. It never posts payment information to GitHub.

1. After paying, the sponsor selects the contribution, opens **Already paid? Request a listing**, enters a name or alias, and consents. They add the date and reference in their email client and send privately.
2. Match the reference, settled amount and date against your own payment records. Check that the reference has not already been claimed. Resolve discrepancies privately. A submitted form or screenshot is insufficient.
3. For Cloudflare use the [private sponsor commands](CONTRIBUTIONS.md) to approve, rename or remove a listing in D1. Keep apps/website/sponsors.json empty for this deployment. Static credits cannot be removed by a refund webhook. Never commit private contact or payment details.

The interactive preview stays in the browser. Choosing anonymous support clears the name and skips the listing request. Once published, anyone can select a public name and download its PNG badge or thank-you card. The share button uses the system share sheet where supported and downloads the card otherwise. These are public keepsakes, not payment receipts.

The site is static. Payment confirmation and publication are manual. Payment provider notifications do not change the list.

### General feedback

On bolketype.shahji.dev the contact form sends a private message to the [owner dashboard](https://bolketype.shahji.dev/api/admin) under **Inbox**. Configure the [owner token](CONTRIBUTIONS.md) to read and manage messages. The production D1 binding stores the message, topic, optional name and required reply email for 90 days. The first request creates or upgrades the inbox table. Direct submission requires PAYMENT_ENV=production. The email copy is handled separately as described above. Sponsor approval still requires a separate consent and payment check.

The form acknowledges delivery only after D1 accepts it. Retrying a preserved draft after a lost response uses the same request ID. A daily keyed hash limits submissions to five per network address per UTC day, with a 500 message rolling daily cap. If the form is unavailable, users can copy the draft or contact bolketype@shahji.dev.

### Desktop and other website builds

The default contact action opens a prefilled GitHub issue. Confirm the repository accepts issues from your audience before public distribution. The topic and message are sent to GitHub when the user opens the draft. A public issue can expose the message after submission. URLs may also appear in browser history. The interface warns against sharing transcripts or sensitive data.

For email drafts, set `email` to a public support address. No message is submitted automatically. The copy option works without any contact configuration.

## Verification

Rebuild both the Windows and website bundles after changing configuration. Run `npm.cmd test` and `npm.cmd run site:test`. Check the payee and amount on a separate device before announcing contributions. Cancel the test before payment.
