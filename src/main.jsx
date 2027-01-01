import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { registerSW } from './lib/push.js';
import { applyLang, savedLang } from './lib/i18n.js';
import { applyTheme, savedTheme } from './lib/theme.js';
import '@fontsource-variable/instrument-sans/wght.css';
import './styles.css';

applyTheme(savedTheme());
applyLang(savedLang());

createRoot(document.getElementById('root')).render(<App />);
registerSW();
