# MYTUTOR lessons database and access rules

© MBOGLABS. All rights reserved.

This is how lessons, classes and purchases are stored in Supabase.
Everything here is created by `supabase/migrations/004_lessons_and_access.sql`.

## 1. Class structure

Tree: **subsystem → level → stream → class**. Each series is its own class,
with its own subjects, lesson list and price.

| Subsystem | Primary | Secondary (general) |
|---|---|---|
| Anglophone | Class 1–6 | Form 1–5, Lower Sixth, Upper Sixth |
| Francophone | SIL, CP, CE1, CE2, CM1, CM2 | 6e, 5e, 4e, 3e; Seconde, Première, Terminale in series A, ABI, AC, C, D, E, SH, TI (ids `2nde-c`, `1ere-d`, `terminale-ti`…) |

- 47 classes, stored as columns (`level`, `stream`, `series`) on the `classes`
  table **and** as fields in `public/config/classes.json`. Keep both lists the same.
- Technical education is not included yet; `stream = 'technical'` is ready for it.
- In the app, choosing a class goes: subsystem → Primary / Secondary → class,
  with one heading per stream and each class's series shown as one row.

## 2. Shared lessons

Series often share lessons (e.g. the same Computer Science lesson in 2nde D and
2nde TI). A lesson is stored **once** and **placed** in as many classes as needed.

| Table | Holds |
|---|---|
| `lesson_contents` | WHAT the lesson is: titles EN/FR, icon, file `content/<id>.html`, `version` |
| `lessons` | WHERE it appears: class + subject + position (+ `published`). One row per class that shows it |

- Fix a shared lesson once (`version + 1`): every class that shows it gets the fix.
- Each placement has its own position, so the same lesson can be free in one
  class and paid in another.
- A shared file can be downloaded if **any** class that shows it is open to the
  account. A lesson placed in a free class is therefore free everywhere: do not
  share paid exam lessons with a free class by mistake.
- A lesson still shown in a class cannot be deleted. Remove its placements first.

## 3. Free and paid lessons

- **Normal classes:** every lesson is free.
- **Exam classes** (21): Class 6, CM2, Form 5, 3e, Upper Sixth, and every series
  of Première and Terminale.
  - The first **10 lessons of every subject** are free (`classes.free_lessons`,
    can change per class). This counts the lessons listed **before** a lesson in
    its subject, not its position number.
  - The rest is paid **per class**: one purchase opens every subject of that class.
  - Sold **per term** or for the **whole school year**. One purchase covers every
    student of the account who is in that class.
  - A term purchase stays open through the holiday after that term, until the
    next term starts (term 3: until the school year ends). A year purchase is open
    from the first to the last day of the school year.

| Exam class | Term | School year |
|---|---|---|
| Class 6 / CM2 | 1,000 FCFA | 2,500 FCFA |
| Form 5, 3e, Upper Sixth, Première (all series), Terminale (all series) | 1,500 FCFA | 4,000 FCFA |

Prices live in the database (`classes.price_term_fcfa`, `classes.price_year_fcfa`),
so the app and the payment function always use the same numbers. To change one:

```sql
update public.classes set price_term_fcfa = 1500, price_year_fcfa = 4000 where id = 'form-5';
```

## 4. Where things live

| What | Where |
|---|---|
| Classes (level, stream, series, prices), subjects, lesson placements | Postgres tables, readable by every logged-in account |
| Lesson contents (titles, file, version) | `lesson_contents`, readable by every logged-in account |
| Lesson HTML files | Private Storage bucket `lessons`, path `content/<content-id>.html` |
| School calendar | `school_years` and `terms` (add each year's dates before selling) |
| Purchases | `entitlements`: one row per purchase, `plan` = `term` (with `term_id`) or `year` (with `school_year_id`) |
| The access rule | `can_access_lesson()`: one function, used by the Storage policy |

- Everyone logged in can read the catalog, so parents can see paid lessons
  before buying. Only the files are protected.
- The app can never write these tables. The catalog is written by the upload
  script (service role key, on the developer's computer only); purchases are
  written by the payment function after mobile money confirms the payment.

## 5. Permanent ids

- Lesson content: e.g. `cs-intro-algorithms`.
- Placement: `class_id + subject_id + content_id`, e.g.
  `2nde-ti/informatique/cs-intro-algorithms`.

Never rename or reuse them: progress and purchases point to them.

## 6. School calendar and the summer term

Each school year has 4 terms. Terms 1–3 follow the official calendar (joint
MINEDUB/MINESEC order of 14 August 2026); term 4 is the **summer term**, sold at
the term price so students can use the holidays to learn the class they start
in September.

| Term | Dates 2026–2027 | A purchase of this term opens lessons… |
|---|---|---|
| 1 | 7 Sep – 27 Nov 2026 | until term 2 starts |
| 2 | 30 Nov 2026 – 5 Mar 2027 (Christmas inside) | until term 3 starts |
| 3 | 8 Mar – 30 Jul 2027 (Easter inside) | until 30 July, the end of official exams |
| Summer (4) | 12 Jun – 6 Sep 2027 | until the school year ends |
| **Year** | 7 Sep 2026 – 6 Sep 2027 | the whole year, summer included |

- Term 3 officially ends on 11 June; it is stored as 30 July so exam candidates
  keep access during exams. It overlaps with the summer term on purpose.
- Rule: a term purchase is open from its first day until the later of its own
  end date and the day before the next term starts (summer: the end of the
  school year). Free lessons have no date limit.
- Migration `005_summer_term.sql` added the summer term for 2026–2027.

Each new school year, once the official calendar is published:

```sql
insert into public.school_years values ('2027-2028', '<first day>', '<day before next year>');
insert into public.terms values
  ('2027-2028-t1',     '2027-2028', 1, '<start>', '<end>'),
  ('2027-2028-t2',     '2027-2028', 2, '<start>', '<end>'),
  ('2027-2028-t3',     '2027-2028', 3, '<start>', '<end of official exams>'),
  ('2027-2028-summer', '2027-2028', 4, '<day after classes end>', '<day before next year>');
```