import React from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './ui';
import './styles.css';
import { Byte } from './Byte';
const companion = window.location.hash === '#byte';
if (companion) document.documentElement.classList.add('byte-window');
createRoot(document.getElementById('root')!).render(
  <React.StrictMode>{companion ? <Byte /> : <App />}</React.StrictMode>,
);
