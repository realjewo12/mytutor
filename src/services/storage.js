// © MBOGLABS. All rights reserved.
// ONE place for everything saved on the device.
//
// Why a wrapper? Today we use the browser's localStorage. In step 6 the
// Android/iPhone app will use Capacitor "Preferences" instead, because
// phones can wipe browser storage when space is low. Only this file
// will change; the rest of the app keeps calling get/set/remove.
//
// The functions are async (return Promises) because Capacitor's are.

const PREFIX = 'mytutor:'; // avoids clashes with lesson pages' own storage

export async function get(key, fallback = null) {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    // Storage blocked or corrupted value: behave as if nothing was saved.
    return fallback;
  }
}

export async function set(key, value) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
    return true;
  } catch {
    return false; // e.g. storage full; callers can warn the user
  }
}

export async function remove(key) {
  try {
    localStorage.removeItem(PREFIX + key);
  } catch {
    /* nothing to do */
  }
}
