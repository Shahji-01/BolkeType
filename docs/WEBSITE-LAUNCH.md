# BolKe Type landing page

The website source lives in apps/website. The desktop and browser playground share Clean mode text formatting. Browser dictation uses the browser's recognition service and may involve online processing. No automatic microphone start. Test recognition on HTTPS in a supported browser with a non-sensitive phrase. Try permission denial, stopping, closing, re-opening and typing when offline.

## Local checks

With the current version's Windows installer and VSIX in release/<version>, run these commands from the repository root.

```powershell
npm.cmd run site:build
npm.cmd run site:test
node scripts/prepare-pages.mjs
node scripts/test-launch.mjs
node scripts/test-sponsors.mjs
```

Open release/website/index.html for the local installer preview. The browser tests exercise film playback, controls, responsive views, the mock speech API, captions, policy links, model descriptions, custom sponsor amounts and the installer checksum. Simulated speech cannot certify the user's real browser service. Use release/pages as the Pages staging directory. Its download links point to the matching GitHub release. The local preview directory may also contain older downloads.

## Release

The release build generates Getting Started, Docs, Compare, Download, About, Changelog and the missing-page view from `scripts/website-library.mjs`. Add the current version to its release list before building. Update the dated comparison against its linked sources when plans change. Download size and SHA-256 come from the packaged executable. The local preview keeps relative links and the staged copy points to GitHub Releases.

The launch test serves staged files through a simulated deployment, including a nested missing URL. It checks the seven pages at six widths, sitemap entries, local search, onboarding progress, calculator outcomes and download guidance. It prevents installer downloads and does not publish. The sponsor test uses example data and intercepts checkout. Actual browser recognition, payment and installation still require checks in the intended environment.

The signed release workflow reads optional public site variables from the Windows signing environment. See [support setup](SUPPORT.md). Publishing checks the installer URL and compares the hosted checksum file before deploying Pages. For a custom host, configure its routing separately and use its full HTTPS base URL for SITE_URL.

- The default public address is https://shahji-01.github.io/GupShup-Liko/. Set SITE_URL before site:build for another host. Confirm the canonical and social image URLs after deploying. On a project subpath, submit the sitemap URL directly to the search console. A robots file is only effective at the origin root.
- Keep apps/website/media under version control. The web copy of Next Monday is independent of the ignored production folder. Run node scripts/site-media.mjs with Chrome installed to regenerate the illustrations and social card after artwork changes. Update the English caption timings in launch.ts if the film changes.
- Check the privacy and terms copy in scripts/site-pages.mjs against your actual hosting, contact details, payment processing and distribution terms. Confirm the repository accepts issues or configure email. See SUPPORT.md for the optional contribution setup.
- Use the signed Windows release workflow for a public signed release. It validates Windows signatures before setting SITE_SIGNED and prepares the site with the installer and checksum linked to GitHub Releases. The workflow needs the signing environment and GitHub Pages configured for Actions. Confirm the release, installer and hash URLs are reachable after publication.
- Keep the unsigned disclosure in local previews. Staging the files does not authorize publishing the release or enabling payments.
