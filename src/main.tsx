import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './index.css';

// Megkeressük az `index.html`-ben lévő <div id="root"> elemet,
// és elindítjuk benne a React alkalmazásunkat.
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
