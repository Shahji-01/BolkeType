import React from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './ui';
import './styles.css';
import './finish.css';
import './workspace.css';
import { Byte } from './Byte';
import { Caption } from './Caption';
const caption = window.location.hash === '#caption';
const companion = window.location.hash === '#byte';
if (companion || caption) document.documentElement.classList.add('byte-window');
createRoot(document.getElementById('root')!).render(
  <React.StrictMode>{caption ? <Caption /> : companion ? <Byte /> : <App />}</React.StrictMode>,
);
