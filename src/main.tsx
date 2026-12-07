import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { preloadData } from './hooks';
import './styles.css';

// Be om vedvarende lagring slik at Safari ikke rydder bort data.
if (navigator.storage?.persist) {
  navigator.storage.persisted().then((p) => (p ? true : navigator.storage.persist())).catch(() => undefined);
}

preloadData();

// Uten støtte for animerte sideoverganger brukes en enklere inngangsanimasjon.
if (typeof (document as { startViewTransition?: unknown }).startViewTransition !== 'function') {
  document.documentElement.classList.add('no-vt');
}

// Gjør at :active (trykk-effekt) virker på iPhone.
document.addEventListener('touchstart', () => undefined, { passive: true });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
