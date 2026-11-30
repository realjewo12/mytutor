// © MBOGLABS. All rights reserved.
// Turns on the offline cache (public/sw.js) for the BUILT web app.
// Not during "npm run dev" (it would hide your edits), and not inside the
// Android/iPhone app (there, all files are already on the phone).

export function registerOfflineCache() {
  const isDev = import.meta.env.DEV;
  // Capacitor adds window.Capacitor inside the Android/iPhone app.
  const isNativeApp = Boolean(window.Capacitor?.isNativePlatform?.());
  if (isDev || isNativeApp || !('serviceWorker' in navigator)) return;

  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch((err) => {
      console.warn('[offline] service worker not registered:', err.message);
    });
  });
}
