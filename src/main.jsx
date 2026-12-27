import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { registerSW } from './lib/push.js';
import { applyTheme, savedTheme } from './lib/theme.js';
import '@fontsource-variable/instrument-sans/wght.css';
import './styles.css';

applyTheme(savedTheme());

createRoot(document.getElementById('root')).render(<App />);
registerSW();
