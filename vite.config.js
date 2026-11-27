// © MBOGLABS. All rights reserved.
// Vite = the dev server (npm run dev) and the build tool (npm run build).
import { defineConfig } from 'vite';

export default defineConfig({
  // './' makes every path in the built app relative.
  // Needed later so the same build works inside the Android app (Capacitor),
  // where files are not served from the root of a website.
  base: './',
  server: {
    // Lets a phone on the same Wi-Fi open the dev app (see README).
    host: true,
  },
});
