// © MBOGLABS. All rights reserved.
// App entry point: prepares language, registers screens, starts the router.

import './styles.css';
import { registerOfflineCache } from './pwa.js';
import { initNetwork, onNetworkChange } from './services/network.js';
import { initI18n, t, onLangChange } from './i18n.js';
import { addRoute, setGuard, startRouter, go, currentName } from './router.js';
import { getCurrentAccount, reconnectIfNeeded } from './services/auth.js';
import { isConfigured } from './services/supabase.js';
import { isDemo } from './services/demo.js';
import { getCurrentStudent, updateStudent, onStudentsChanged } from './services/students.js';
import { landingScreen, hasValidClass } from './services/landing.js';
import { syncNow, syncSoon } from './services/sync.js';
import { welcomeScreen } from './screens/welcome.js';
import { loginScreen } from './screens/login.js';
import { signupScreen } from './screens/signup.js';
import { studentsScreen } from './screens/students.js';
import { addStudentScreen } from './screens/addStudent.js';
import { chooseClassScreen } from './screens/chooseClass.js';
import { classHomeScreen } from './screens/classHome.js';
import { subjectScreen } from './screens/subject.js';
import { lessonScreen } from './screens/lesson.js';
import { settingsScreen } from './screens/settings.js';

// Screens anyone can see. Every other screen needs a logged-in account.
const PUBLIC_SCREENS = isDemo ? ['welcome'] : ['welcome', 'login', 'signup'];
// Screens that also need a chosen student.
const STUDENT_SCREENS = ['choose-class', 'class-home', 'subject', 'lesson', 'settings'];
// Screens that need the student's class to still exist in classes.json.
const CLASS_SCREENS = ['class-home', 'subject', 'lesson', 'settings'];

async function start() {
  // Auto-updating copyright year in the footer.
  document.getElementById('copyright-year').textContent = new Date().getFullYear();

  await initI18n();
  await initNetwork(); // must come before any screen asks "online?"

  if (!isConfigured && !isDemo) {
    // .env is missing or incomplete: explain instead of failing silently.
    console.error(t('err.config'));
  }

  addRoute('welcome', welcomeScreen); // first = default screen
  addRoute('login', loginScreen);
  addRoute('signup', signupScreen);
  addRoute('students', studentsScreen);
  addRoute('add-student', addStudentScreen);
  addRoute('choose-class', chooseClassScreen);
  addRoute('class-home', classHomeScreen);
  addRoute('subject', subjectScreen);
  addRoute('lesson', lessonScreen);
  addRoute('settings', settingsScreen);

  // Runs before every screen. Everything here reads the phone only: works offline.
  setGuard(async (screen) => {
    const account = await getCurrentAccount();
    if (!account) return PUBLIC_SCREENS.includes(screen) ? null : 'welcome';
    if (PUBLIC_SCREENS.includes(screen)) return landingScreen(); // already logged in

    if (STUDENT_SCREENS.includes(screen)) {
      const student = await getCurrentStudent(account.id);
      if (!student) return 'students';
      if (CLASS_SCREENS.includes(screen) && !(await hasValidClass(student))) return 'choose-class';
    }
    return null; // stay
  });

  // A student was added or changed on this phone -> send it soon.
  onStudentsChanged(() => syncSoon());

  // The language switch also remembers the choice for the current student.
  onLangChange(async (lang) => {
    const account = await getCurrentAccount();
    const student = account && (await getCurrentStudent(account.id));
    if (student && student.lang !== lang) await updateStudent(account.id, student.id, { lang });
  });

  // Network comes back: reopen the online session if needed, then sync.
  // Network lost: refresh the status shown on screen.
  onNetworkChange(async (online) => {
    if (online) {
      const result = await reconnectIfNeeded();
      if (result === 'signedOut') { go('welcome'); return; } // password changed on another phone
      await syncNow();
    }
    if (['students', 'settings'].includes(currentName())) go(currentName()); // redraw status
  });

  startRouter();
  registerOfflineCache(); // offline web app (built version only)
  syncSoon(); // catch up on anything left from last time
}

start();
