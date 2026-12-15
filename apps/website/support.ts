import { createRoot } from 'react-dom/client';
import { createElement } from 'react';
import { SupportPanel } from '../../packages/shared/SupportPanel';
import sponsors from './sponsors.json';
import { destination } from '../../packages/shared/support';
declare const SITE_SUPPORT: Partial<typeof destination>;
if (typeof SITE_SUPPORT !== 'undefined') Object.assign(destination, SITE_SUPPORT);
const supportRoot = document.getElementById('support-root');
if (supportRoot) createRoot(supportRoot).render(createElement(SupportPanel, { sponsors }));
