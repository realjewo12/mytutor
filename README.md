# MYTUTOR: app shell

© MBOGLABS. All rights reserved.

MYTUTOR is an offline tutoring app for Cameroonian students (Anglophone and
Francophone subsystems). This repository is the **shell**: accounts,
students, class selection and a placeholder class home. Lessons are separate
HTML files that are plugged in later (see `public/lessons/`).

**Stack:** plain JavaScript + [Vite](https://vite.dev) (web app / PWA),
Supabase (online accounts), Capacitor (Android app, from step 6; iPhone later).

**Model:** an **account** (parent / guardian: email + phone + password) has
several **students**; each student has a name and a class.

---

## 1. Prerequisites

| Tool | Version | Needed for |
|---|---|---|
| [Node.js](https://nodejs.org) | 22 LTS or newer (Vite 7 needs at least 20.19) | everything |
| A code editor (VS Code is a good choice) | any | editing |
| A free [Supabase](https://supabase.com) project | n/a | step 2 onwards |
| [Android Studio](https://developer.android.com/studio) | latest | step 6 only (building the APK) |

## 2. Run the app locally

```bash
cd mytutor
npm install        # first time, and again whenever package.json changes
npm run dev        # starts the dev server
```

Open the "Local" address it prints, usually **http://localhost:5173**.

**On your phone:** connect it to the same Wi-Fi/hotspot as your computer and
open the "Network" address (e.g. `http://172.20.10.2:5173`). If it does not
load, open the port in the firewall (Ubuntu: `sudo ufw allow 5173`).

Stop the server with `Ctrl + C`. **After editing `.env`, restart it.**

## 2b. Build the offline web app

```bash
npm run build      # makes the final app in dist/ (+ the offline file list)
npm run preview    # serves dist/ at http://localhost:4173
```

The offline cache only works in this **built** version (never in `npm run dev`,
so your edits always show while developing). To put the web app online later,
upload `dist/` to any static host with **HTTPS** (required for offline mode).

## 3. Set up Supabase (once)

### 3.1 Create the project
1. Go to supabase.com → **New project**. Pick a region close to Cameroon
   (a European region) and save the database password somewhere safe.

### 3.2 Auth settings
1. **Authentication → Sign In / Providers → Email**: turn **OFF** "Confirm email"
   (development only; decide before launch).
2. Set the **minimum password length** to **12** (the app also requires 12;
   spaces inside the password are allowed, so passphrases work).

### 3.3 Connect the app (`.env`)
1. Copy `.env.example` to `.env` (same folder as `package.json`).
2. In Supabase **Project Settings → API / API Keys**, copy:
   - the **Project URL** → `VITE_SUPABASE_URL`
   - the **anon** key (or **publishable** key, `sb_publishable_...`) → `VITE_SUPABASE_ANON_KEY`
3. ⚠️ **Never** put the `service_role` / secret key in `.env`: everything in
   `.env` ends up inside the app where anyone can read it.
4. `.env` is in `.gitignore`: it is never committed.

### 3.4 Create the tables
1. Open **SQL Editor → New query**.
2. Paste all of `supabase/migrations/001_accounts_and_students.sql` → **Run**.
3. Do the same, one file at a time and in order, for
   `002_login_attempts.sql` and `003_phone_check.sql`.
4. Check **Table Editor**: you see `profiles`, `students` and `login_attempts`, all with RLS enabled.

### 3.5 Deploy the phone-login function
Email login works without this; phone login needs it.

**Option A: in the browser (easiest)**
1. **Edge Functions → Deploy a new function → Via Editor**.
2. Name it exactly `login-with-phone`.
3. Replace the example code with all of `supabase/functions/login-with-phone/index.ts` → **Deploy**.
4. Open the function's settings and turn **OFF** "Verify JWT" / "Enforce JWT
   verification" (the person is not logged in yet when calling it), then save.

**Option B: with the Supabase CLI**
```bash
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF     # the id in your project URL
npx supabase functions deploy login-with-phone --no-verify-jwt
```

## 4. Add, remove or rename a class (no code changes)

Edit `public/config/classes.json`. Each class looks like this:

```json
{ "id": "form-6", "name": { "en": "Form 6", "fr": "Form 6" }, "lessons": "lessons/form-6/manifest.json" }
```

- **`id`** is permanent: lowercase letters, digits and `-`, unique across both
  subsystems. Students' saved choices point to this id.
- **To rename**, change only `name`, never `id`.
- **To remove**, delete the line. Students who had it will choose again.
- The order in the file is the order on screen.

Check your edit with `npm run check:classes`, then reload the app.

## 5. Project structure

```
index.html                     page skeleton + copyright footer
public/config/classes.json     ✏️ class list you edit
public/lessons/<class-id>/     🔌 manifest.json + one folder per subject with your HTML lessons
scripts/check-classes.mjs      validates classes.json
scripts/check-lessons.mjs      validates every class's lessons (npm run check:lessons)
docs/LESSONS.md                how to plug your lessons in
supabase/migrations/           database tables + security rules (run in SQL Editor)
supabase/functions/            server function for phone login
src/main.js                    start-up: language, screens, login guard
src/router.js                  one screen at a time (#/screen-name)
src/i18n.js + i18n/            English / French texts
src/ui.js                      safe helpers to build screens and forms
src/services/supabase.js       Supabase connection (reads .env)
src/services/auth.js           sign up, log in (online + offline), log out
src/services/accounts.js       accounts saved on this phone, current account
src/services/offlineVault.js   offline password check (PBKDF2, never the password)
src/services/students.js       students saved on this phone (works offline)
src/services/sync.js           sends / receives students to / from Supabase
src/services/landing.js        which screen to open after login
src/services/lessons.js        reads a class's subjects and lessons (manifest)
src/services/lessonsValidate.js  manifest rules (safe file paths only)
src/services/validation.js     email / phone / password checks
src/services/classes.js        loads classes.json
src/services/storage.js        everything saved on the device
src/screens/                   welcome, signup, login, students, addStudent,
                               chooseClass, classHome, subject, lesson, settings
src/styles.css                 neutral shell styles
src/pwa.js                     turns on the offline cache (built web app only)
public/sw.js                   the offline cache (service worker)
public/manifest.webmanifest    name + icons for "Install app"
scripts/precache.mjs           lists the files to keep offline (runs during npm run build)
```

## 6. Build progress

- [x] Step 1: project structure, language switch, class list loading
- [x] **Step 2: Supabase + online sign up / log in (email or phone) / log out**
- [x] **Step 3: offline login + several accounts per device**
- [x] **Step 4: students ("Who is learning?") + class selection + sync**
- [x] **Step 5: class home + lesson plug-in (sandboxed), settings menu, `docs/LESSONS.md`**
- [x] **Step 6a: offline web app (PWA): installable, works in airplane mode**
- [ ] Step 6b: Android APK (Capacitor)

## 7. How to test

### Step 1
1. Tap **Français**: all text switches; reload: it stays French.
2. `npm run check:classes` says the file is valid. Break a comma: it shows an error.

### Step 2
1. Without `.env`: the start screen shows an orange "not connected to Supabase" message.
2. **Sign up** with an email, a phone like `6 70 00 00 00`, and a password of 12+
   characters (e.g. `mango tree kribi 2026`). You land on "You are logged in", with your phone shown as `+237670000000`.
3. In Supabase **Authentication → Users** you see the account; in
   **Table Editor → profiles** you see its phone and language.
4. **Reload** the page: you are still logged in.
5. **Log out** → start screen. Log in with the **email**, log out, then log in
   with the **phone number** (any format: `670000000`, `+237 6 70 00 00 00`).
6. Wrong password → "Wrong email, phone number or password", and the password box empties.
7. Sign up again with the same email → "already uses this email". Same phone with
   a new email → "already used by another account". A password ending with a space →
   "cannot start or end with a space" (spaces inside are fine). A common password like `Password1234` → "too common or has appeared in a data leak".
8. Open `http://localhost:5173/#/students` while logged out → you are sent to the start screen.
9. Browser DevTools → Network → "Offline", try to log in → the "No internet" message.
   (Offline login arrives in step 3.)
10. **Attempt limit** (needs `002_login_attempts.sql` + the updated function):
    log in by **phone** with a wrong password 5 times; the 6th try, even with the
    right password, says "Too many attempts". Table Editor → `login_attempts`
    shows 5 rows. Delete them (or wait 15 minutes) → the right password works
    and the rows are removed.

### Step 3: offline login and several accounts

Test in your computer's browser at **http://localhost:5173** (offline login needs
the browser's crypto, which is only available on `localhost`, `https://` and
inside the installed app; it is **not** available on `http://172.20.10.2:5173`).
To simulate airplane mode: DevTools (F12) → **Network** tab → throttling menu →
**Offline**. Switch back to **No throttling** to go online.

1. Online, log in (or sign up). The home screen shows **● Online**. Log out:
   the start screen lists the account under "Accounts on this phone".
2. Go **Offline**. Tap the account: email filled in, cursor in the password box,
   blue "No internet" notice. Right password → home with **Offline mode**.
3. Offline, log in with the **phone number** instead: it works too.
4. Offline, an account never used on this browser → "not been used on this phone yet".
5. Offline, 5 wrong passwords → "Too many wrong passwords. Wait 15 minutes".
6. Back online: create a second account, log out → both accounts are listed,
   most recent first.
7. Online, wrong password → "Wrong … password" (no offline shortcut when online).
8. Log in offline, then go back online: within a second the home screen
   switches to **● Online** (the online session reopens by itself).
9. ✕ next to an account → confirm → it disappears from this phone
   (it still exists in Supabase).
10. DevTools → **Application** → Local Storage → `mytutor:accounts`: you see a
    `verifier` (salt + hash), and **never** the password.

### Step 4: students and classes

1. Log in: you land on **"Who is learning?"** (empty the first time).
2. **Add a student** → first name → **Anglophone** → **Class 1** → "Hello, …!" with
   "Class 1 · Anglophone" and the dashed **Lessons** spot.
3. **Students** → add a second student → **Francophone** → **6e** → the screens
   switch to **French** (each student keeps their own language).
4. Supabase **Table Editor → students**: both rows, with `class_id` and `lang`.
5. **Airplane mode test:** log out → DevTools **Offline** → tap your account →
   password → you land **directly on the last student's class**.
6. Still offline: open the other student → **Change class** → pick another class.
   The students screen shows "1 change(s) waiting to be sent".
7. Go back **online**: within a few seconds the message disappears and Supabase
   shows the new class.
8. **New phone simulation:** DevTools → Application → Local Storage → right-click
   `http://localhost:5173` → **Clear**. Log in again online: both students
   come back from Supabase.
9. **classes.json:** add `{ "id": "form-6", "name": { "en": "Form 6", "fr": "Form 6" } }`
   to the Anglophone list, reload → it appears in the class grid. Remove `6e`,
   reload, open a 6e student → "The class saved before is no longer available".
   (Undo your edits afterwards.)

### Step 5: lessons and menu

1. Choose a student in **Class 1**: the class home shows two subjects,
   **🔢 Mathematics (0 lessons)** and **🧪 Test (1 lesson)**.
2. Mathematics → "No lessons in this subject yet". Back → **Test** → **Sample lesson**:
   it fills the screen with a "← Test" bar. Tap ⭐ a few times.
   Its **Security check** must say *"Read the app's data: blocked ✔"*.
3. The top bar or the browser/phone **Back** button goes up one level: lesson →
   subject → class home.
4. A class without lessons (e.g. CP) says "No lessons for CP yet".
5. **⚙️ Menu**: change class, switch student, remove a student (confirm),
   language, "Save now", log out, remove this account from the phone.
6. Switch to **Français** in the menu, reopen the lesson: it starts in French.
7. Break `public/lessons/class-1/manifest.json` (remove a comma): the class home
   shows a clear error; `npm run check:lessons` too. Undo afterwards.

### Step 6a: offline web app

1. `npm run build` → the last lines say `✔ offline cache list: version …, N files`.
2. `npm run preview` → open **http://localhost:4173**, log in, choose a student,
   open the sample lesson once.
3. DevTools (F12) → **Application → Service workers**: `sw.js` is "activated and running".
4. **Network → Offline**, then **reload the page**: the app still opens. Log in
   offline → you land on your class. The sample lesson opens; it starts in the
   app language; its security check still says "blocked ✔".
5. Still offline, a lesson never opened before → "not saved on this phone yet".
6. **Install it:** in Chrome's address bar (or menu ⋮ → "Install MYTUTOR" /
   "Add to Home screen" on a phone), the app opens in its own window with the M icon.
7. After changing code: `npm run build` again → reload twice → the new version is used.
