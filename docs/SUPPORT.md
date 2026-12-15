# Support setup

The desktop app and site read the same public configuration from [support.ts](../packages/shared/support.ts). Values are included in the distributed JavaScript. Never put payment secrets or API keys here.

## Contributions

For the website only, the build can override the shared configuration with public environment variables. Supply `SITE_SUPPORT_EMAIL` and either both `SITE_UPI` and `SITE_PAYEE`, or a single `SITE_CHECKOUT` HTTPS URL. An email alone enables contact while keeping payments off. If all variables are blank, the shared defaults apply. Use GitHub Actions variables for the signed release workflow. These values appear in the browser bundle and must be safe to publish.

Rebuild the website after changes. In the preview, check the destination name, currency and amount before sharing a QR code. A hosted checkout may require the payer to enter the amount manually. Confirm that the private listing draft opens with the intended recipient. Never test with a real transfer unless separately authorized.

The default configuration leaves payment disabled. The suggested amounts are ₹71, ₹299, ₹499 and ₹1,111. Custom amounts accept whole rupees from ₹1 through ₹9,99,999. Payment services may set lower limits.

- To show a local UPI QR, set both `upi` and `payee` to the intended public ID and payee name. The user scans the code and reviews the recipient and amount in their payment app.
- Alternatively set `paymentPage` to a trusted HTTPS checkout URL that allows the payer to enter an amount. The selected amount is a suggestion. The user enters it on the payment page. UPI takes precedence when both are configured.
- The app does not collect payment credentials or track payment status. It never marks a contribution as paid.

## Contact

### Sponsor recognition

Contributions of ₹1,111 or more, including custom amounts, qualify for an optional landing-page credit. Configure a payment destination and a public support email in `packages/shared/support.ts` before inviting sponsors. The email button opens a draft only. It never posts payment information to GitHub.

1. After paying, the sponsor selects the contribution, opens **Already paid? Request a listing**, enters a name or alias, and consents. They add the date and reference in their email client and send privately.
2. Match the reference, settled amount and date against your own payment records. Check that the reference has not already been claimed. Resolve discrepancies privately. A submitted form or screenshot is insufficient.
3. Add only the approved public name to the JSON array in `apps/website/sponsors.json`, either as a string or as an object such as `{"name":"Example Studio","since":2026}` if the year should appear. Never commit email addresses, transaction details or receipts. An empty array shows an invitation without any names.
4. Run `npm.cmd run site:build`, `npm.cmd run site:test` and `node scripts/test-sponsors.mjs`. Publish the rebuilt site. For a rename or removal, confirm the request privately, update the list and publish again.

The interactive preview stays in the browser. Choosing anonymous support clears the name and skips the listing request. Once published, anyone can select a public name and download its PNG badge or thank-you card. The share button uses the system share sheet where supported and downloads the card otherwise. These are public keepsakes, not payment receipts.

The site is static. Payment confirmation and publication are manual. Payment provider notifications do not change the list.

### General feedback

The default contact action opens a prefilled GitHub issue. Confirm the repository accepts issues from your audience before public distribution. The topic and message are sent to GitHub when the user opens the draft. A public issue can expose the message after submission. URLs may also appear in browser history. The interface warns against sharing transcripts or sensitive data.

For email drafts, set `email` to a public support address. No message is submitted automatically. The copy option works without any contact configuration.

## Verification

Rebuild both the Windows and website bundles after changing configuration. Run `npm.cmd test` and `npm.cmd run site:test`. Check the payee and amount on a separate device before announcing contributions. Cancel the test before payment.
