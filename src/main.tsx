import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';

// Шрифты самохостятся через @fontsource (DESIGN_SYSTEM § 4.1):
// внешних запросов к Google Fonts нет, кириллица включена в каждый набор.
import '@fontsource-variable/unbounded';
import '@fontsource-variable/manrope';
import '@fontsource-variable/literata';
import '@fontsource-variable/jetbrains-mono';

import './styles/index.css';
import { App } from './App';

const container = document.getElementById('root');

if (!container) {
  throw new Error('Не найден корневой элемент #root');
}

createRoot(container).render(
  <StrictMode>
    <HashRouter>
      <App />
    </HashRouter>
  </StrictMode>,
);
