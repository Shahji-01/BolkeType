# BolKe Type on Cloudflare Free

Cloudflare Pages serves the website. Pages Functions runs the Worker in `functions/api`. Only `/api/*` invokes it. D1 stores verification records and approved aliases. GitHub Releases hosts the Windows installer. Razorpay handles checkout, refunds and settlement.

## Check locally

Use Node 24, Python 3 and the dependencies from the lockfile. Run from the repository root.

```powershell
npm.cmd run site:cloudflare
npm.cmd run cf:init
npm.cmd run cf:test
npm.cmd run checkout:check
npm.cmd run release:test
npm.cmd run cf:dev
```

Open http://127.0.0.1:8788/ and check the site, movie, extension, refund policy and a nested missing URL. By default GET /api/sponsors returns [] and POST /api/razorpay returns 404. Stop with Ctrl+C. The local configuration applies migrations only on this machine. The Worker test uses disposable D1, simulated Razorpay responses and signed fixtures.

For an isolated browser check, run the following in a fresh PowerShell session with Chrome installed. The intermediate build contains live links. Only open it through the test, which intercepts all browser requests.

```powershell
$env:PAYMENT_ENV='production'
$env:SITE_SUPPORT_EMAIL='bolketype@shahji.dev'
$env:SITE_PAYMENTS_CONFIRMED='true'
$env:CF_PAGES_BRANCH='main'
try {
  npm.cmd run site:cloudflare
  if ($LASTEXITCODE -eq 0) { node scripts/test-cloudflare.mjs }
} finally {
  $env:SITE_PAYMENTS_CONFIRMED='false'
  $env:PAYMENT_ENV='preview'
  npm.cmd run site:cloudflare
}
```

## Cut over after approval

1. Preserve the existing DNS record and Vercel deployment for rollback. Before pushing, pause automatic Vercel deployments or disconnect Git there. Confirm the new files including functions and migrations are in the reviewed commit. A push to a connected production branch can deploy immediately.
2. In Workers & Pages select Pages and connect the GitHub repository Shahji-01/BolkeType. Choose main, repository root, no framework, build command `npm ci --include=dev --ignore-scripts && npm run site:cloudflare` and output `release/cloudflare`. Set `SKIP_DEPENDENCY_INSTALL=true`, `NODE_VERSION=24` and a supported Python 3 version. Set Functions compatibility date 2026-01-01. Do not use dashboard drag and drop because the API needs compilation.
3. Keep checkout disabled initially. Check the pages.dev deployment and the matching public installer checksum. If the installer or checksum is missing, publish the matching GitHub release separately and rebuild Pages. No Windows installer is uploaded to Cloudflare.
4. Follow [contribution setup](CONTRIBUTIONS.md) to bind the production D1 database and add production secrets. Keep preview deployments isolated. Redeploy and confirm GET /api/sponsors returns HTTP 200 and an array. A 503 means the binding, schema or quota needs attention.
5. Add bolketype.shahji.dev under Pages custom domains. Replace the existing Vercel record for this subdomain with the Pages target when prompted. Keep mail and other domain records intact. Confirm active HTTPS and check the homepage, download, policy pages and /api/sponsors on the custom domain.
6. Configure the webhook, enable hosted links and verify delivery as described in the contribution guide. Monitor failed events and usage. Keep the old deployment available through the cutover. For rollback disable checkout, restore the saved DNS target and reconcile any missed payments in Razorpay. Keep D1 intact.
7. The Vercel build is retained only for a static fallback with checkout disabled. The Windows release workflow does not publish the site. Rebuild Cloudflare Pages after publishing a new matching installer.

## Free usage

Keep the account on Workers Free. Static files bypass Functions. The sponsor wall loads near the support section. Free limits include 100,000 Worker requests per day, 10 ms CPU per invocation, 5 million D1 rows read and 100,000 rows written per day. Index updates count toward writes. Monitor usage before the caps. If API requests fail the static site can still serve hosted checkout links. Pause links if manual reconciliation is unavailable. Razorpay fees and domain renewal are separate.

See [Pages limits](https://developers.cloudflare.com/pages/platform/limits/), [Workers limits](https://developers.cloudflare.com/workers/platform/limits/), [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/) and [custom domains](https://developers.cloudflare.com/pages/configuration/custom-domains/).

## Additional desktop release checks

The website source lives in apps/website. The desktop and browser playground share Clean mode text formatting. Browser dictation uses the browser's recognition service and may involve online processing. No automatic microphone start. Test recognition on HTTPS in a supported browser with a non-sensitive phrase. Try permission denial, stopping, closing, re-opening and typing when offline.

### Offline installer preview

With the current version's Windows installer and VSIX in release/<version>, run these commands from the repository root.

```powershell
npm.cmd run site:build
npm.cmd run site:test
node scripts/prepare-pages.mjs
npm.cmd run release:check
node scripts/test-launch.mjs
node scripts/test-sponsors.mjs
```

Open release/website/index.html for the local installer preview. The browser tests exercise film playback, controls, responsive views, the mock speech API, captions, policy links, model descriptions, custom sponsor amounts and the installer checksum. Simulated speech cannot certify the user's real browser service. The separate release/pages directory is only a legacy staging target. Its download links point to the matching GitHub release. The local preview directory may also contain older downloads.

## Release

The release build generates Getting Started, Docs, Compare, Download, About, Changelog and the missing-page view from `scripts/website-library.mjs`. Add the current version to its release list before building. Update the dated comparison against its linked sources when plans change. Download size and SHA-256 come from the packaged executable. The local preview keeps relative links and the staged copy points to GitHub Releases.

The launch test serves staged files through a simulated deployment, including a nested missing URL. It checks the seven pages at six widths, sitemap entries, local search, onboarding progress, calculator outcomes and download guidance. It prevents installer downloads and does not publish. The sponsor test uses example data and intercepts checkout. Actual browser recognition, payment and installation still require checks in the intended environment.
