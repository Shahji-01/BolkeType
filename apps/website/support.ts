import { createRoot } from 'react-dom/client';
import { createElement } from 'react';
import { SupportPanel } from '../../packages/shared/SupportPanel';
import sponsors from './sponsors.json';
const supportRoot = document.getElementById('support-root');
if (supportRoot) createRoot(supportRoot).render(createElement(SupportPanel, { sponsors }));
