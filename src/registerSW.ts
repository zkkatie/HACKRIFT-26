// Registers public/sw.js (model caching + offline). Model caching is on in dev too, since the demo
// runs from `npm run dev`; full offline caching of the app itself only in the production build,
// so it never serves stale code while we're editing.
export function registerServiceWorker() {
  if (!('serviceWorker' in navigator) || !window.isSecureContext) return;
  const url = `${import.meta.env.BASE_URL}sw.js${import.meta.env.PROD ? '?shell=1' : ''}`;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(url).catch(e => console.warn('[sw] not registered', e));
  });
}
