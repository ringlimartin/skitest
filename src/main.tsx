import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles.css';

// Be om vedvarende lagring slik at Safari ikke rydder bort data.
if (navigator.storage?.persist) {
  navigator.storage.persisted().then((p) => (p ? true : navigator.storage.persist())).catch(() => undefined);
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
