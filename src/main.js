// © MBOGLABS. All rights reserved.
// App entry point: prepares language, registers screens, starts the router.

import './styles.css';
import { initI18n, t } from './i18n.js';
import { addRoute, setGuard, startRouter, go } from './router.js';
import { getCurrentUser, onSignedOut } from './services/auth.js';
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

  // Runs before every screen: sends people to the right place.
  setGuard(async (screen) => {
    const user = await getCurrentUser();
    if (!user && !PUBLIC_SCREENS.includes(screen)) return 'welcome';
    if (user && PUBLIC_SCREENS.includes(screen)) return 'home';
    return null; // stay
  });

  // If the session ends (e.g. logged out elsewhere), go back to the start.
  onSignedOut(() => go('welcome'));

  startRouter();
}

start();
