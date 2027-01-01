# MYTUTOR: lessons database and paid access rules

© MBOGLABS. All rights reserved.

_Decided 1 January 2027. Implemented in `supabase/migrations/004_lessons_and_access.sql` (tested on PostgreSQL 16)._

## Class structure
Tree: **subsystem → level → stream → class**. Each series is its own class (own subjects, lesson list, price).

| Subsystem | Primary | Secondary (general) |
|---|---|---|
| Anglophone | Class 1–6 | Form 1–5, Lower Sixth, Upper Sixth |
| Francophone | SIL, CP, CE1, CE2, CM1, CM2 | 6e, 5e, 4e, 3e; Seconde, Première, Terminale in series A, ABI, AC, C, D, E, SH, TI (ids `2nde-c`, `1ere-d`, `terminale-ti`…) |

- 47 classes. Stored as columns (`level`, `stream`, `series`) on `classes` and as fields in `public/config/classes.json`; both lists must stay the same.
- Technical education: not included yet (`stream = 'technical'` is ready for it).
- The old ids `2nde`, `1ere`, `terminale` no longer exist: students who had one are asked to choose their class again.
- App: choose class = subsystem → Primary / Secondary → class, with one heading per stream and each class's series shown as one row.

## Shared lessons (many-to-many)
Series often share lessons (e.g. the same Computer Science lesson in 2nde D and 2nde TI). A lesson is stored **once** and **placed** in as many classes as needed:

- `lesson_contents` = WHAT the lesson is: titles EN/FR, icon, file `content/<id>.html`, `version`.
- `lessons` = WHERE it appears: class + subject + position (+ published). One row per placement.
- Fix a shared lesson once (`version + 1`): every class that shows it gets the fix.
- Each placement has its own position, so the free-10 rule is per class: the same lesson can be free in one class and paid in another.
- The free-10 rule counts the lessons **before** a lesson in its subject (its rank), not the position number: the first 10 lessons listed are free, whatever their numbers.
- A shared file can be downloaded if **any** class that shows it is open to the account. Placing a lesson in a free class makes it free everywhere, so do not share paid exam content with a free class by mistake.
- A content still used by a class cannot be deleted (remove its placements first).
- Phones store files by content id: a family with children in two series downloads a shared lesson once, and progress (by content id) survives a change of series.

## Pricing rules
- **Normal classes:** every lesson free.
- **Exam classes:** Class 6, CM2, Form 5 (O/L), 3e (BEPC), Upper Sixth (A/L), and every series of Première (Probatoire) and Terminale (BAC): 21 classes.
  - First **10 lessons of every subject** free (setting `classes.free_lessons`, can change per class).
  - The rest is paid **per class**: one purchase opens all subjects of that class. No per-subject sales.
  - Sold **per term**, or for the **full school year** at a lower price. One payment covers every student of the account in that class.
  - A **term** purchase stays open through the holiday after that term, until the next term starts (term 3: until the school year ends). A **year** purchase is open from the first to the last day of the school year.

| Exam class | Term | School year |
|---|---|---|
| Class 6 / CM2 | 1,000 FCFA | 2,500 FCFA |
| Form 5, 3e, Upper Sixth, Première (all series), Terminale (all series) | 1,500 FCFA | 4,000 FCFA |

- Prices are stored in the database (`classes.price_term_fcfa`, `classes.price_year_fcfa`), so the app and the payment function always use the same numbers. Change a price with one `update`, no new app version.
- Prices and per-class sales confirmed 1 January 2027 (this replaces the earlier per-subject + bundle rule).
- Income target: 45,000 FCFA/month on average over 12 months, after 3% payment fees and before Supabase and tax. That is about 557,000 FCFA of sales a year, e.g. 100 secondary + 63 primary yearly purchases. Each purchase records `amount_fcfa`, so income can be checked against this target.
- Still open: school licences and sponsored codes (the table already accepts `source` = payment / school / code).

## Where things live
| What | Where |
|---|---|
| Catalog: classes (level, stream, series, prices), subjects, lesson placements (order) | Postgres tables, readable by every logged-in account |
| Lesson contents (titles EN/FR, file, version) | `lesson_contents` table, readable by every logged-in account |
| Lesson HTML files | Private Storage bucket `lessons`, path `content/<content-id>.html` |
| School calendar | `school_years` and `terms` (add each year's dates before selling) |
| What an account paid for | `entitlements`: one row per purchase, `plan` = `term` (with `term_id`) or `year` (with `school_year_id`) |
| The access rule | `can_access_lesson()`: one function, used by the Storage policy |

Only the upload script (service role, on the developer's computer) writes the catalog; only the payment function writes entitlements.

## Permanent ids
- Content id, e.g. `cs-intro-algorithms`.
- Placement: `class_id + subject_id + content_id`, e.g. `2nde-ti/informatique/cs-intro-algorithms`.
Never rename or reuse them.

## Next steps
1. Add the 2026-2027 school year and its three terms (real dates) to `school_years` and `terms`.
2. Upload script: build lesson → upload HTML once to `content/<id>.html` → add/update the content row → add one placement per class that shows it.
3. App catalog service: sync changed rows (`updated_at`), build the level/stream tree and one in-memory `Map` per session, download lessons per subject (FIFO download queue with retry, files keyed by content id) into IndexedDB / Capacitor Filesystem.
4. Progress: a `Set` of finished content ids per student, synced like students.
5. Mobile money payment function (MTN MoMo, Orange Money): reads the price from `classes`, and after a confirmed payment writes ONE entitlement row (`plan` term or year) with `amount_fcfa` and the transaction reference.
6. Move the current public lessons into the database (they stay free: non-exam classes).
7. Later: technical education classes.
