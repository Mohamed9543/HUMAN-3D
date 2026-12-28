import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './index.css';

// After a new version is published, a page left open asks for files that are gone. Loading it again gets the new ones,
// but only once in a while, so a file that is really missing ends in the error page and not in a loop.
window.addEventListener('vite:preloadError', (event) => {
  const last = Number(history.state?.reloadedAt ?? 0);
  if (Date.now() - last < 60_000) return;
  event.preventDefault();
  history.replaceState({ ...history.state, reloadedAt: Date.now() }, '');
  window.location.reload();
});

createRoot(document.getElementById('root')).render(<StrictMode><App /></StrictMode>);
