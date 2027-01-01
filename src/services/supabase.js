// © MBOGLABS. All rights reserved.
// The single Supabase client used by the whole app.
// Values come from the .env file (see .env.example). Vite only exposes
// variables starting with VITE_ to the app.

import { createClient } from '@supabase/supabase-js';
import { isDemo } from './demo.js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const isConfigured = Boolean(url && key) && !isDemo; // the demo never talks to a server

// Where Supabase keeps the login session on the device. A fixed name lets
// us clear it ourselves if logging out happens without internet.
export const SESSION_STORAGE_KEY = 'mytutor:supabase-session';

export const supabase = isConfigured
  ? createClient(url, key, {
      auth: {
        persistSession: true,     // stay logged in after closing the app
        autoRefreshToken: true,   // renew the session when online
        detectSessionInUrl: false, // we do not use email links for login
        storageKey: SESSION_STORAGE_KEY,
      },
    })
  : null;
