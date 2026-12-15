# BolKe Type landing page

## Vercel

Import the repository root with the Other framework preset. Keep the install, build and output settings from `vercel.json`. Add `bolketype.shahji.dev` in Vercel Domains and use the CNAME target Vercel assigns. The canonical URL defaults to `https://bolketype.shahji.dev/`.

Run `npm run site:vercel` with Node 24 and Python 3. This builds the extension and static files in `release/vercel` without packaging Windows binaries. Payments are disabled. Set `SITE_SUPPORT_EMAIL` only after verifying incoming mail.

If the public GitHub release checksum is missing, the site shows release status. After publishing the matching installer and checksum, redeploy on Vercel to enable direct downloads. Confirm the public download and checksum match. The GitHub Pages workflow is independent.

The website source lives in apps/website. The desktop and browser playground share Clean mode text formatting. Browser dictation uses the browser's recognition service and may involve online processing. No automatic microphone start. Test recognition on HTTPS in a supported browser with a non-sensitive phrase. Try permission denial, stopping, closing, re-opening and typing when offline.

## Local checks

With the current version's Windows installer and VSIX in release/<version>, run these commands from the repository root.

```powershell
npm.cmd run site:build
npm.cmd run site:test
node scripts/prepare-pages.mjs
npm.cmd run release:check
node scripts/test-launch.mjs
node scripts/test-sponsors.mjs
```

Open release/website/index.html for the local installer preview. The browser tests exercise film playback, controls, responsive views, the mock speech API, captions, policy links, model descriptions, custom sponsor amounts and the installer checksum. Simulated speech cannot certify the user's real browser service. Use release/pages as the Pages staging directory. Its download links point to the matching GitHub release. The local preview directory may also contain older downloads.

## Release

The release build generates Getting Started, Docs, Compare, Download, About, Changelog and the missing-page view from `scripts/website-library.mjs`. Add the current version to its release list before building. Update the dated comparison against its linked sources when plans change. Download size and SHA-256 come from the packaged executable. The local preview keeps relative links and the staged copy points to GitHub Releases.

The launch test serves staged files through a simulated deployment, including a nested missing URL. It checks the seven pages at six widths, sitemap entries, local search, onboarding progress, calculator outcomes and download guidance. It prevents installer downloads and does not publish. The sponsor test uses example data and intercepts checkout. Actual browser recognition, payment and installation still require checks in the intended environment.

## Release checklist

1. For a free launch leave payment variables unset. Keep local test keys outside Git. A build containing hosted contributions requires `SITE_PAYMENTS_CONFIRMED=true` after checking the live destination. A local checkout build cannot be staged for Pages. See [support setup](SUPPORT.md).
2. Run the checks above. Each new website and Pages build replaces the previous output directory after staging succeeds. Previous builds are retained under `.local`. Serve `release/website` for local testing. Only `release/pages` goes to GitHub Pages.
3. Commit the reviewed sources including new scripts and tests. Configure Pages for GitHub Actions. Put the signing certificate and password in the `windows-signing` environment secrets `WINDOWS_CERTIFICATE` and `WINDOWS_CERTIFICATE_PASSWORD`. Run **Signed Windows release** with **publish** off. This builds artifacts without creating a GitHub release or tag.
4. On a clean Windows x64 machine, check the signed installer, install, download Whisper Small and dictate into an editor. Test a denied microphone, background chat, exit and uninstall. On a second profile test upgrading with existing settings and history. Keep a backup.
5. After approval run the same workflow on the reviewed commit with **publish** on. It creates the public release, downloads the hosted installer and verifies SHA-256 before deploying Pages. If that check fails, inspect the existing release before retrying. The release may already be public.
6. Verify the public download, version, checksum, feedback channel and update prompt. For a custom host, configure its routing separately and use its full HTTPS base URL for SITE_URL.

- The default public address is https://shahji-01.github.io/GupShup-Liko/. Set SITE_URL before site:build for another host. Confirm the canonical and social image URLs after deploying. On a project subpath, submit the sitemap URL directly to the search console. A robots file is only effective at the origin root.
- Keep apps/website/media under version control. The web copy of Next Monday is independent of the ignored production folder. Run node scripts/site-media.mjs with Chrome installed to regenerate the illustrations and social card after artwork changes. Update the English caption timings in launch.ts if the film changes.
- Check the privacy and terms copy in scripts/site-pages.mjs against your actual hosting, contact details, payment processing and distribution terms. Confirm the repository accepts issues or configure email. See SUPPORT.md for the optional contribution setup.
- Use the signed Windows release workflow for a public signed release. It validates Windows signatures before setting SITE_SIGNED and prepares the site with the installer and checksum linked to GitHub Releases. The workflow needs the signing environment and GitHub Pages configured for Actions. Confirm the release, installer and hash URLs are reachable after publication.
- Keep the unsigned disclosure in local previews. Staging the files does not authorize publishing the release or enabling payments.
