// © MBOGLABS. All rights reserved.
// MYTUTOR service worker: makes the web app work OFFLINE.
//
// A service worker is a small script the browser keeps between visits. It sits
// between the app and the network:
//   - at install: saves every app file listed in sw-manifest.json (made by "npm run build"),
//   - afterwards: answers from those saved copies, so airplane mode works,
//   - lessons: saved the first time each one is opened online.
// It NEVER touches requests to other websites (e.g. Supabase): those always go
// to the network, so login data is never stored here.
// Only used in the built web app, not during "npm run dev", and not in the Android app.

const PREFIX = 'mytutor-';
const LESSONS_CACHE = 'mytutor-lessons'; // kept across versions (lessons are big)

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const res = await fetch('sw-manifest.json', { cache: 'no-store' });
    const { version, files } = await res.json();
    const cache = await caches.open(PREFIX + version);
    await cache.addAll(files.map((f) => new Request(f, { cache: 'reload' })));
    await self.skipWaiting(); // use the new version at the next page load
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    // Delete caches of older versions (keep the current one and the lessons).
    const keep = new Set([LESSONS_CACHE, await currentCacheName()]);
    for (const name of await caches.keys()) {
      if (name.startsWith(PREFIX) && !keep.has(name)) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return; // network as usual

  if (url.pathname.includes('/lessons/')) {
    event.respondWith(lessonFirstFromNetwork(req));
  } else {
    event.respondWith(appFileFromCache(req));
  }
});

// App files: saved copy first (fast, offline), network if missing.
async function appFileFromCache(req) {
  const name = await currentCacheName();
  const cache = name ? await caches.open(name) : null;
  const hit = cache && (await cache.match(req, { ignoreSearch: true }));
  if (hit) return hit;
  try {
    return await fetch(req);
  } catch (err) {
    // Offline and not saved: for a page, answer with the app itself.
    if (req.mode === 'navigate' && cache) {
      const page = await cache.match('./');
      if (page) return page;
    }
    throw err;
  }
}

// Lessons and their manifests: network first (always the latest when online),
// saved copy when offline.
async function lessonFirstFromNetwork(req) {
  const cache = await caches.open(LESSONS_CACHE);
  try {
    const res = await fetch(req);
    if (res.ok) await cache.put(req, res.clone());
    return res;
  } catch (err) {
    const hit = await cache.match(req, { ignoreSearch: true }); // ignore ?lang=…
    if (hit) return hit;
    throw err;
  }
}

async function currentCacheName() {
  const names = (await caches.keys()).filter((n) => n.startsWith(PREFIX) && n !== LESSONS_CACHE);
  // Several during an update: the newest install wins (last created).
  return names[names.length - 1] ?? null;
}
