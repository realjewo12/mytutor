// © MBOGLABS. All rights reserved.
// ONE place that knows whether the phone has a network connection.
//
// Why not just navigator.onLine? Inside the Android app (Android WebView) it often
// stays "true" even in airplane mode, and the 'online'/'offline' events never fire.
// Capacitor's Network plugin asks Android itself. On the web, the same plugin uses
// the browser's navigator.onLine and events, so there is one code path everywhere.
//
// Note: "connected" means the phone has a network (Wi-Fi / mobile data), not that
// our server answers. Failed requests are still handled where they happen.

import { Network } from '@capacitor/network';

let connected = typeof navigator === 'undefined' ? true : navigator.onLine;
const listeners = [];

/** Call once at start-up (main.js), before showing the first screen. */
export async function initNetwork() {
  try {
    connected = (await Network.getStatus()).connected;
    await Network.addListener('networkStatusChange', (status) => {
      const changed = status.connected !== connected;
      connected = status.connected;
      if (changed) listeners.forEach((fn) => fn(connected));
    });
  } catch (err) {
    // Plugin missing (e.g. not synced yet): fall back to the browser's signal.
    console.warn('[network] plugin unavailable, using navigator.onLine:', err?.message ?? err);
    window.addEventListener('online', () => { connected = true; listeners.forEach((fn) => fn(true)); });
    window.addEventListener('offline', () => { connected = false; listeners.forEach((fn) => fn(false)); });
  }
}

/** true = the phone has a network connection right now. */
export function isOnline() {
  return connected;
}

/** fn(true) when the connection comes back, fn(false) when it is lost. */
export function onNetworkChange(fn) {
  listeners.push(fn);
}
