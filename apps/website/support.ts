import { createRoot } from 'react-dom/client';
import { createElement } from 'react';
import { SupportPanel } from '../../packages/shared/SupportPanel';
import sponsors from './sponsors.json';
import { destination, sponsorName } from '../../packages/shared/support';
const supportRoot = document.getElementById('support-root');
if (supportRoot) {
  const root = createRoot(supportRoot);
  root.render(createElement(SupportPanel, { sponsors }));
  if (destination.sponsorApi && (location.protocol === 'https:' || location.hostname === '127.0.0.1')) {
    // demo.ts only loads this module near the support section.
    void fetch('/api/sponsors', { signal: AbortSignal.timeout(5000), credentials: 'omit' })
      .then((response) => (response.ok ? response.json() : []))
      .then((rows) => {
        if (
          Array.isArray(rows) &&
          rows.every((r) => sponsorName.safeParse(r?.name).success && Number.isInteger(r.since))
        ) {
          root.render(createElement(SupportPanel, { sponsors: [...sponsors, ...rows] }));
        }
      })
      .catch(() => {
        /* Keep the static wall available if the service is offline. */
      });
  }
}
