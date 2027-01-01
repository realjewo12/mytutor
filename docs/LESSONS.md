# Plugging your lessons into MYTUTOR

© MBOGLABS. All rights reserved.

The app shell never contains lesson content or lesson design. Each class
**points to a folder**; inside it, **one folder per subject** holds your HTML
lesson pages, and one `manifest.json` lists the subjects and their lessons.
Add files there and they appear in the app: no code changes.

```
public/config/classes.json                "lessons": "lessons/class-1/manifest.json"
                                                    │
public/lessons/class-1/manifest.json      ◄─────────┘  subjects + lessons (titles EN/FR, file names)
public/lessons/class-1/maths/counting-to-10.html       one self-contained lesson page
public/lessons/class-1/maths/shapes.html
public/lessons/class-1/english/the-alphabet.html
public/lessons/class-1/science/my-body.html
public/lessons/cp/manifest.json                        same idea for every class id
public/lessons/cp/mathematiques/...
```

In the app: **class home → subject buttons (🔢 Mathematics · 12 lessons) →
that subject's lessons → the lesson opens full screen**, with a slim
"← Mathematics" bar on top. The phone's Back button goes up one level each time.

---

## 1. Add lessons for a class

1. Find the class **id** in `public/config/classes.json` (e.g. `class-1`, `cp`, `6e`, `form-1`).
2. Create `public/lessons/<class-id>/` (the path must match that class's `"lessons"` value).
3. For each subject, create a folder named after the **subject id**, e.g.
   `public/lessons/class-1/maths/`, and copy that subject's `.html` lessons into it.
4. Create or update `public/lessons/<class-id>/manifest.json`:

```json
{
  "version": 2,
  "subjects": [
    {
      "id": "maths",
      "name": { "en": "Mathematics", "fr": "Mathématiques" },
      "icon": "🔢",
      "lessons": [
        {
          "id": "counting-to-10",
          "title": { "en": "Counting to 10", "fr": "Compter jusqu'à 10" },
          "file": "counting-to-10.html",
          "icon": "🔟"
        },
        {
          "id": "shapes",
          "title": { "en": "Shapes around us", "fr": "Les formes autour de nous" },
          "file": "shapes.html"
        }
      ]
    },
    {
      "id": "english",
      "name": { "en": "English", "fr": "Anglais" },
      "icon": "🔤",
      "lessons": [
        {
          "id": "the-alphabet",
          "title": { "en": "The alphabet", "fr": "L'alphabet" },
          "file": "the-alphabet.html"
        }
      ]
    }
  ]
}
```

Then check and reload:

```bash
npm run check:lessons
```

It **fails** on a bad manifest, a missing file or an **empty** (0-byte) file, and
**warns** about `.html` files in the class folder that no manifest entry lists
(users cannot open those).

It prints `✔ class-1: 2 subject(s): maths 2, english 1`, or tells you exactly what
is wrong (bad JSON, missing file, missing French name…).

### Manifest rules

**Subject**

| Field | Required | Rule |
|---|---|---|
| `id` | yes | lowercase letters, digits, `-`; unique in the class; **also the folder name** |
| `name` | yes | `{ "en": "...", "fr": "..." }`, shown on the subject button |
| `icon` | no | one emoji (default 📚) |
| `lessons` | yes | list of lessons (can be empty: the subject shows "No lessons yet") |

**Lesson**

| Field | Required | Rule |
|---|---|---|
| `id` | yes | lowercase letters, digits, `-`; unique in the subject |
| `title` | yes | `{ "en": "...", "fr": "..." }`, shown on the lesson button |
| `file` | yes | an `.html` file **inside the subject folder** (sub-folders OK, e.g. `unit1/shapes.html`) |
| `icon` | no | one emoji (default: the lesson number 1, 2, 3…) |

- **Order** in the file = order on screen (subjects and lessons).
- Subject names can follow each subsystem: e.g. `"Mathematics"` for Class 1,
  `"Mathématiques"` for CP. Each class has its own manifest.
- **For security, refused:** `../`, absolute paths, and any web address
  (`https://…`). A manifest can never open an outside website.
- A class **without** a manifest simply shows "No lessons for … yet".

### Standard subjects: Anglophone Class 1–6

Classes 1–6 all use these subject ids (= folder names), in this order. Each one
already has a folder, a manifest entry and one sample lesson. Add new lessons
to the same folders.

| Folder (`id`) | English | French | Icon |
|---|---|---|---|
| `maths` | Mathematics | Mathématiques | 🔢 |
| `french` | French | Français | 💬 |
| `ict` | ICT | TIC (Informatique) | 💻 |
| `history` | History | Histoire | 🏛️ |
| `geography` | Geography | Géographie | 🌍 |
| `english` | English | Anglais | 🔤 |
| `civics` | Civics | Éducation civique | 🤝 |
| `health-education` | Health Education | Éducation à la santé | 🩺 |
| `environmental-education` | Environmental Education | Éducation environnementale | 🌱 |
| `technology` | Technology & Engineering | Technologie et ingénierie | ⚙️ |

The sample lessons are short (4 "Learn" cards + a 3-question quiz, EN/FR,
read-aloud). They follow every rule in section 2. Replace each one with your
full lesson when it is ready: keep the same file name, or update the manifest.

---

## 2. What a lesson page receives, and what it may not do

### Language
The app tells every lesson which language to **start** in (the student's language):

- in the **Android app**: in the address, `your-lesson.html?lang=en` or `?lang=fr`;
- in the **web app** (offline version): in `window.MYTUTOR.lang` (`"en"` or `"fr"`),
  because there the app hands the page to the frame directly and the address has no `?lang=`.

So a lesson reads **both** (this also works when you open the file directly to test it):

```js
var appLang = (window.MYTUTOR && window.MYTUTOR.lang) || new URLSearchParams(location.search).get('lang');
var lang = appLang === 'fr' ? 'fr' : 'en';
```

The lesson's own EN/FR switch keeps working. A lesson that reads only `?lang=`
still works everywhere, but in the web app it would start in English.

### The sandbox (security)
Lessons run inside a **sandboxed frame**: `sandbox="allow-scripts allow-modals"`.
So a lesson, including any mistake in AI-generated code, **cannot read the app's
login data or students**, and cannot take over the app.

| Works ✔ | Does not work ✘ |
|---|---|
| JavaScript, inline SVG, CSS animations | `localStorage` / `sessionStorage` (they throw an error) |
| Touch, drag & drop, keyboard | Reading or changing the app around it (`window.parent`, `window.top`) |
| Voice (Web Speech API) | Opening other pages or websites |
| `alert()` / `confirm()` (e.g. "Restart?") | Cookies |
| Fullscreen | Loading anything from the internet (and it must work offline anyway) |

Your Level prompts already say: *"Browser storage is optional. If used, wrap every
read and write in try/catch, and the lesson must work without it."* That is
exactly what the sandbox needs. Keep progress in JavaScript variables.

### Test the sandbox (optional, for the developer)
`docs/samples/security-check.html` is a tiny page that shows, inside the app,
whether it can read the app's data. To use it:

1. Copy it into a subject folder, e.g. `public/lessons/class-1/maths/security-check.html`.
2. Add it to that subject's `"lessons"` in the class manifest:
   `{ "id": "security-check", "title": { "en": "Security check", "fr": "Vérification" }, "file": "security-check.html" }`
3. Open it in the app: it must say *"Read the app's data: blocked ✔"*.
4. **Remove it again** (file + manifest line) before you commit: it is not a lesson.

---

## 3. Add this block to your MASTER / Level prompts

Copy it into the technical section (e.g. after "M9. TECHNICAL & PORTABILITY"):

```
## MYTUTOR APP INTEGRATION
* The lesson runs inside the MYTUTOR app, in a sandboxed iframe
  (sandbox="allow-scripts allow-modals", no allow-same-origin).
* Start language: read window.MYTUTOR.lang first (web app), then the "lang" URL
  parameter (?lang=en or ?lang=fr, Android app); default to English if both are
  missing. The EN/FR switch still works:
    var appLang = (window.MYTUTOR && window.MYTUTOR.lang)
      || new URLSearchParams(location.search).get('lang');
    var lang = appLang === 'fr' ? 'fr' : 'en';
* localStorage/sessionStorage are NOT available: keep all state in JavaScript
  variables. Any storage access must be inside try/catch and never required.
* Never access window.parent or window.top. Never navigate away, open new windows
  or link to external websites.
* No login, no account, no class selection inside the lesson: the app does that.
* Still deliver ONE self-contained, offline HTML file with no external assets.
```

---

## 4. Test a new lesson

1. `npm run check:lessons` → ✔ for the class.
2. `npm run dev` → log in → choose a student in that class → the subject
   appears; open it → the lesson button appears.
3. Open the lesson: it fills the screen and starts in the student's language.
4. Switch the app language (⚙️ Menu → Language) → reopen: the lesson starts in the other language.
5. DevTools (F12) → Console: no red errors from the lesson.
6. The top bar (or the phone's Back button) returns to the subject, then to the class home.

## 5. Size and offline

- **Android app:** every lesson in `public/lessons/` is inside the app, so all of
  them work offline from the start. Every lesson makes the APK bigger.
- **Web app:** to save data, a lesson is saved on the phone the **first time it is
  opened online**; after that it works offline. A lesson never opened says so
  clearly when offline.

Keep files small (inline SVG, no embedded videos). Downloading lessons on demand
is a later feature (out of scope for now);
the manifest format is ready for it.
