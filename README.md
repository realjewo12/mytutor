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

## 3. Set up Supabase (once)

### 3.1 Create the project
1. Go to supabase.com → **New project**. Pick a region close to Cameroon
   (a European region) and save the database password somewhere safe.

### 3.2 Auth settings
1. **Authentication → Sign In / Providers → Email**: turn **OFF** "Confirm email"
   (development only; decide before launch).
2. If you see a **minimum password length** setting, set it to **8**
   (the app already requires 8).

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
public/lessons/                🔌 your lesson HTML files (later)
scripts/check-classes.mjs      validates classes.json
supabase/migrations/           database tables + security rules (run in SQL Editor)
supabase/functions/            server function for phone login
src/main.js                    start-up: language, screens, login guard
src/router.js                  one screen at a time (#/screen-name)
src/i18n.js + i18n/            English / French texts
src/ui.js                      safe helpers to build screens and forms
src/services/supabase.js       Supabase connection (reads .env)
src/services/auth.js           sign up, log in, log out
src/services/validation.js     email / phone / password checks
src/services/classes.js        loads classes.json
src/services/storage.js        everything saved on the device
src/screens/                   welcome, signup, login, home (temporary)
src/styles.css                 neutral shell styles
```

## 6. Build progress

- [x] Step 1: project structure, language switch, class list loading
- [x] **Step 2: Supabase + online sign up / log in (email or phone) / log out**
- [ ] Step 3: offline login + several accounts per device
- [ ] Step 4: students + class selection
- [ ] Step 5: class home placeholder, settings, lesson plug-in guide
- [ ] Step 6: offline web app (PWA) + Android APK

## 7. How to test

### Step 1
1. Tap **Français**: all text switches; reload: it stays French.
2. `npm run check:classes` says the file is valid. Break a comma: it shows an error.

### Step 2
1. Without `.env`: the start screen shows an orange "not connected to Supabase" message.
2. **Sign up** with an email, a phone like `6 70 00 00 00`, and a password of 8+
   characters. You land on "You are logged in", with your phone shown as `+237670000000`.
3. In Supabase **Authentication → Users** you see the account; in
   **Table Editor → profiles** you see its phone and language.
4. **Reload** the page: you are still logged in.
5. **Log out** → start screen. Log in with the **email**, log out, then log in
   with the **phone number** (any format: `670000000`, `+237 6 70 00 00 00`).
6. Wrong password → "Wrong email, phone number or password", and the password box empties.
7. Sign up again with the same email → "already uses this email". Same phone with
   a new email → "already used by another account". A password with a space →
   "cannot contain spaces". A common password like `Password123` → "too weak or leaked".
8. Open `http://localhost:5173/#/home` while logged out → you are sent to the start screen.
9. Browser DevTools → Network → "Offline", try to log in → the "No internet" message.
   (Offline login arrives in step 3.)
10. **Attempt limit** (needs `002_login_attempts.sql` + the updated function):
    log in by **phone** with a wrong password 5 times; the 6th try, even with the
    right password, says "Too many attempts". Table Editor → `login_attempts`
    shows 5 rows. Delete them (or wait 15 minutes) → the right password works
    and the rows are removed.
