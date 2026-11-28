// © MBOGLABS. All rights reserved.
// App entry point: prepares language, registers screens, starts the router.

import './styles.css';
import { initI18n, t } from './i18n.js';
import { addRoute, setGuard, startRouter, go, currentName } from './router.js';
import { getCurrentAccount, reconnectIfNeeded } from './services/auth.js';
import { isConfigured } from './services/supabase.js';
import { welcomeScreen } from './screens/welcome.js';
import { loginScreen } from './screens/login.js';
import { signupScreen } from './screens/signup.js';
import { homeScreen } from './screens/home.js';

// Screens anyone can see. Every other screen needs a logged-in account.
const PUBLIC_SCREENS = ['welcome', 'login', 'signup'];

async function start() {
  // Auto-updating copyright year in the footer.
  document.getElementById('copyright-year').textContent = new Date().getFullYear();

  await initI18n();

  if (!isConfigured) {
    // .env is missing or incomplete: explain instead of failing silently.
    console.error(t('err.config'));
  }

  addRoute('welcome', welcomeScreen); // first = default screen
  addRoute('login', loginScreen);
  addRoute('signup', signupScreen);
  addRoute('home', homeScreen);
  // Coming next: whoIsLearning, addStudent, chooseClass, classHome, settings.

  // Runs before every screen. "Logged in" = an account is current on THIS
  // phone, which works offline (no server call needed).
  setGuard(async (screen) => {
    const account = await getCurrentAccount();
    if (!account && !PUBLIC_SCREENS.includes(screen)) return 'welcome';
    if (account && PUBLIC_SCREENS.includes(screen)) return 'home';
    return null; // stay
  });

  // Internet is back: after an offline login, open the online session quietly.
  window.addEventListener('online', async () => {
    const result = await reconnectIfNeeded();
    if (result === 'signedOut') go('welcome'); // password was changed on another phone
    else if (result === 'reconnected' && currentName() === 'home') go('home'); // refresh status
  });
  // Redraw the home status when the connection drops.
  window.addEventListener('offline', () => {
    if (currentName() === 'home') go('home');
  });

  startRouter();
}

start();
