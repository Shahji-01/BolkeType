# BolKe Type contributions

Production on bolketype.shahji.dev uses four fixed pages and a server-created Razorpay payment link for custom contributions. Enter ₹1 to ₹1,00,000 in whole rupees once. The Pages Function checks the range, converts to paise, disables partial payment and checks the returned amount and destination. It needs the same production Razorpay keys as verification and Payment Links enabled for this account. Links expire after one hour. Only a verified capture counts. The old custom page remains independent of this limit. Set SITE_PAYMENTS_CONFIRMED=false and redeploy to disable new website checkouts. Deactivate any previously distributed links separately in Razorpay.

Razorpay handles collection and settlement. Check the registered bank, hosting eligibility and two-step verification. Enable Payment Receipts on each live page and link the [refund policy](https://bolketype.shahji.dev/refunds.html) in page terms. Confirm the support inbox receives mail.

## Enable automatic verification

Hosted payments work independently. Until verification is confirmed, check Transactions → Payments manually in Live Mode. The webhook processes INR captures for the configured merchant account, including other pages. Use a dedicated account if unrelated transactions must stay separate. No capture automatically grants a listing.

1. Create a D1 database named bolketype-payments on Workers Free. In its SQL console run the statements in migrations/0001_contributions.sql in order. In the Pages project settings add the D1 binding DB to Production only. Leave Preview unbound. Never use wrangler.local.jsonc for production.
2. Set these variables in Pages Production only. Use encrypted secrets for all RAZORPAY_ values. Use sensitive storage for private values. Keep secrets out of Git, chat, screenshots and client variables.

| Variable | Source |
| --- | --- |
| RAZORPAY_ACCOUNT_ID | Use the exact case-sensitive live webhook account_id including its acc_ prefix. The Worker also accepts the same bare merchant ID in this setting. |
| RAZORPAY_KEY_ID | Live Razorpay API key ID |
| RAZORPAY_KEY_SECRET | Matching live key secret |
| RAZORPAY_WEBHOOK_SECRET | Independent random secret shared only with the Razorpay webhook |
| PAYMENT_ENV | production |
| SITE_SUPPORT_EMAIL | bolketype@shahji.dev |
| SITE_PAYMENTS_CONFIRMED | false initially, true after webhook setup |

3. Redeploy Pages and complete the [domain checks](WEBSITE-LAUNCH.md). In Razorpay Live Mode open Account & Settings → Webhooks. Add **https://bolketype.shahji.dev/api/razorpay** with the same webhook secret and a monitored alert email. Select payment.captured, refund.processed, payment.dispute.created and payment.dispute.lost.
4. Set SITE_PAYMENTS_CONFIRMED=true and rebuild Pages on main. Confirm delivery on the next genuine payment and compare the operator status command with Razorpay. Review failures and request replay. Recheck missed captures with verify. Remove disputed listings manually if delivery failed.

The webhook checks the signature, merchant and payment details. A hashed reference and amount are retained for 90 days. Processed refunds including partial refunds and disputes remove listings and block replay. Blocked references persist. Review resolved disputes manually.

## Owner dashboard

Set the Production-only encrypted Pages secret `BOLKE_ADMIN_TOKEN` to a unique password-manager-generated 48-character random alphanumeric value. Keep it separate from all provider credentials. Redeploy Pages after changing it. With the secret absent, the route returns 404. Open [the owner dashboard](https://bolketype.shahji.dev/api/admin) in a private browser window and enter that value. The sign-in page is public when enabled. Only the owner token grants access to data and changes. Requests use HTTPS, the token stays in page memory and the session clears after 15 minutes without a dashboard request. To revoke access rotate the secret and redeploy.

Use **Sync payments** to scan the merchant account and **Verify or recover** to check one Razorpay payment ID and the exact whole-rupee amount independently. Check the ₹1 counter after sync. To confirm specific payments, verify each ID separately. The table shows shortened hashes and when D1 recorded each payment. Blocked references represent refunded or disputed payments. The total covers recorded captures across the INR account and excludes blocked entries. It does not represent bank settlements or net revenue.

**Publish or rename sponsor** requires the private request, email match, consent, page check and at least ₹1,111. **Remove sponsor** takes the original payment ID. The dashboard never initiates charges or refunds. Keep the dashboard off shared screens and sign out when finished.

## Automatic reconciliation

The dashboard separates D1 **Payments** from the **Razorpay** view. Overview trends group retained amounts by the day D1 recorded them in India. A delayed import can appear later than the provider creation date. Amounts grouped by price do not identify which hosted page was used. Payment filters and CSV use the ledger. Export supports up to 1,000 matching records and contains shortened references, recorded UTC times, amounts, approved aliases and status. Keep downloads private.

The owner-only Razorpay view reads the last 90 days directly from the merchant account, ten rows per page. Original IDs, method, fee and refunded amounts are shown on demand. Payer email and phone are excluded. Select a payment ID to compare D1, recover a missing verified payment, or manage a sponsor. **Needs review** means the account shows an eligible capture without a matching retained amount. **Excluded** includes failed, non-INR and refunded payments. **Blocked** takes priority and may indicate a refund or dispute. Use the Razorpay dashboard for the full history, disputes and settlements. Sync never sends money.

The [Reconcile contributions workflow](https://github.com/Shahji-01/BolkeType/actions/workflows/reconcile.yml) requests a sync at minutes 06, 21, 36 and 51 UTC with one completed scheduled scan per UTC hour, when its implementation changes on main, or via Run workflow on main. The standard runner uses GitHub OIDC. Only the pinned repository and workflow on main can invoke the sync route. It receives an empty status response. GitHub gets no Razorpay or D1 credentials. The dashboard secret is independent. The public Pages URL is unchanged and no extra DNS, Cron Worker or paid service is needed. Keep GitHub Actions enabled. GitHub may delay jobs or disable public schedules after prolonged repository inactivity. Activity shows the last scheduled completion separately from manual and push runs. The dashboard catches up on sign-in when a previously completed scan is over an hour old. Sync payments also processes a pending mail batch. If GitHub misses a trigger, use Sync payments and check the next scheduled run.

The first run covers the previous seven days of payments and refunds. Subsequent runs overlap seven days and extend back across longer interruptions up to 90 days. The Worker creates a small D1 cursor table on first use. Each call processes at most ten records per stream. The workflow resumes interrupted scans from the last committed batch and stops after 24 calls per run. Large backlogs may need additional runs. Captures are checked against the Razorpay API and read back from D1. Only payment hashes, original amounts, expiry and explicitly approved public credits are retained in the ledger. Processed partial or full refunds revoke credit. Keep dispute webhooks enabled and check missed disputes manually. Never put payment IDs, emails, keys or webhook contents in GitHub Actions inputs or logs.

For a failed run check Cloudflare Pages deployment status and the production D1 binding, API keys and outbound API access. Then run the workflow again. The workflow can only access the account configured in Pages. A successful run indicates that the returned batches were processed. Confirm specific IDs privately before closing an incident.

## Manage sponsor requests

The private inbox is the review queue. Confirm the requester's checkout mailbox, explicit consent to the exact alias, payment ID, date, amount, project page and absence of disputes. Decline inappropriate requests privately. Never use a screenshot alone as proof.

On a trusted operator machine put RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_D1_ID (database UUID) and CLOUDFLARE_API_TOKEN (D1 edit permission limited to this account) in the ignored file `.local/sponsors.env`, one NAME=value per line. Run from the project root with Node 24. Enter private data only at prompts.

| Command | Action |
| --- | --- |
| npm run sponsors -- status | Look up a verification record without changing it |
| npm run sponsors -- verify | Recheck a payment against Razorpay |
| npm run sponsors -- approve | Verify payer email, consent and amount of at least ₹1,111, then publish or rename |
| npm run sponsors -- list | Review public names and years |
| npm run sponsors -- remove | Unlist by payment ID, including withdrawn consent |

Reload the site to see changes. The public API only returns names and years. Review refund requests individually by email and initiate approved refunds in Razorpay. Check the refund status and wall removal. The operator commands cannot move money.

See [webhook validation](https://razorpay.com/docs/webhooks/validate-test/), [payment retrieval](https://razorpay.com/docs/api/payments/fetch-with-id/), [refund events](https://razorpay.com/docs/webhooks/refunds/) and [D1 bindings](https://developers.cloudflare.com/pages/functions/bindings/).

## Verifying a new contribution

Open Activity and confirm contribution email automation was active before checkout. A real ₹1 custom payment with a controlled email should appear as captured in Razorpay, then in the D1 payment ledger. Look up its pay_ reference in Activity → Payment to email. The private lookup reads the provider record and compares it with D1. The expected mail kinds are thanks and owner. Accepted records mean Brevo accepted the send. Check the destination inboxes or Brevo transactional logs to verify delivery. If missing, use Sync payments and then Process pending emails. Do not repeat the charge. A contribution below ₹1,111 does not qualify for the sponsor wall.

## Optional Cloudflare timer backup

This separate Worker has no HTTP handler. It is not deployed by a Pages build. Use it only with the same merchant and D1 database as Pages. First deploy the matching Pages version that recognizes both scheduler names. Copy wrangler.fallback.jsonc to .local/recovery.jsonc and change main to ../services/contributions/fallback.mjs. Set database_id to the existing bolketype-payments UUID. Keep the copy private.

Build with npx wrangler deploy --config .local/recovery.jsonc --dry-run. For initial setup use a copy with triggers.crons temporarily empty. Deploy that copy, then set RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, BREVO_API_KEY, SUPPORT_ALERT_FROM and SUPPORT_ALERT_EMAIL on the bolketype-recovery Worker using the same encrypted values as Pages. Different credentials can prevent pending mail from being decrypted. Restore both original schedules and deploy with npx wrangler deploy --config .local/recovery.jsonc. Keep workers.dev and preview URLs disabled.

The fallback checks the shared UTC hour at minutes 10, 25, 40 and 55. It processes one page of each unfinished stream per invocation. A separate timer processes a bounded mail batch two minutes later. Activity distinguishes GitHub and Cloudflare completions. A matching GitHub scan skips an hour already completed by the Worker. To disable recovery remove both cron triggers. Check Worker logs and the two D1 cursors if the volume exceeds the available batches.

### Manual dashboard setup without Wrangler login

Run `node scripts/build-recovery.mjs` after installing dependencies. The generated file in .local contains the Worker code only. In Workers & Pages create a standalone Worker named bolketype-recovery. Replace the starter code with the entire .local/bolketype-recovery.js module, save and deploy. Disable public workers.dev and preview URLs. The module has no HTTP handler.

Bind the existing bolketype-payments D1 as DB. Set PAYMENT_ENV to production and copy the five encrypted values listed above from your secure records. Keep credentials out of source code. Deploy these settings before adding the two scheduled triggers from wrangler.fallback.jsonc. The schedules use UTC. Confirm both Cloudflare backup check and Cloudflare mail check in Admin → Activity after the triggers run. A check can succeed without a new payment or recovery. The last recovery time only advances after a scan completes.
