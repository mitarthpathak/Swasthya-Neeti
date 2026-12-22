import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/manrope';
import '@fontsource-variable/syne';
import '@fontsource/cormorant-garamond/600.css';
import '@fontsource/cormorant-garamond/600-italic.css';
import App from './App';
import './styles/base.css';
import './styles/app.css';

// The first version kept the signed-in person's details here.
try {
  localStorage.removeItem('swasthya_neeti_current_user');
} catch {
  // Storage blocked: nothing was kept.
}

// After an update, an open page may ask for a file that no longer exists. Load the new version, once.
window.addEventListener('vite:preloadError', () => {
  if (!navigator.onLine || sessionStorage.getItem('sn.reloaded')) return;
  sessionStorage.setItem('sn.reloaded', '1');
  window.location.reload();
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(console.error));
}
