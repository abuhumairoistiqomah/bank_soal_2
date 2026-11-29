NEO ILMA V3.5.1 — SUBJECT CATALOG + SEMESTER CONSISTENCY
=======================================================

SOURCE BASELINE
---------------
User-provided current application: bank_soal_all(1).zip (NEO ILMA V3.5).
This is a SOURCE PATCH; the production website was not deployed or modified.

MAIN CHANGES
------------
1. Subject Home now shows every subject observed for the ACTIVE CLASS in
   ANY Academic Year / Semester, even when no resources exist this semester.
   Current period counts still use only the current Academic Year and Semester,
   plus blank/general Semester. A subject with 0 current resources is displayed
   with the label "Belum ada materi" and remains clickable.

2. Subject catalog can be supplemented by VERIFIED official school curricula:
   src/data/subjectCatalog.ts
   This optional map is deliberately EMPTY. We do not invent subjects that
   have never appeared in MASTER. Example:
     "2 Inter": ["MATH", "SCIENCE"]
   Add names only after verification. Never replace historical subject data:
   configured subjects and observed subjects are UNIONED and deduplicated.

3. Opening a zero-resource subject shows a contextual empty state with a
   "Kembali ke daftar mapel" action. The previous-year offer is NOT part of
   V3.5.1; it is scheduled for V3.5.2.

4. Bab, Topik, and Jenis File dropdown counts now use exactly the same
   current Academic Year / active Semester (blank included) scope as the
   resource cards. A chapter that exists only in Semester 2 will not appear
   in a Semester 1 dropdown.

5. Semester validation distinguishes:
   "1" or recognized aliases -> Semester 1
   "2" or recognized aliases -> Semester 2
   truly blank/null           -> GENERAL / UNIVERSAL
   other values (e.g. "3")   -> INVALID
   INVALID values do not appear as general materials in semester-constrained
   resource views, nor get indexed as "semester umum" in search.
   Raw original Semester data is preserved for tracing / database correction.

6. Existing V3.5 UX remains: newest ID sorting, manual sort, multi-keyword
   search, uploader search, multi-class, Subject Home, 24 cards/page,
   status at top and statistics at bottom. No backend endpoint changes.

FILES CHANGED / ADDED
---------------------
src/data/subjectCatalog.ts             (new)
src/utils/subjectHome.ts               (changed)
src/utils/smartContext.ts              (changed)
src/utils/periodScope.ts               (new)
src/utils/resourceFilters.ts           (changed)
src/components/SubjectHome.tsx         (changed)
src/components/WorksheetList.tsx       (changed)
scripts/test_cases.ts                  (changed)
README_V3_5_1_SUBJECT_CATALOG_SEMESTER.txt (new)

MANUAL ACCEPTANCE CHECKLIST
---------------------------
[ ] Open class where MATH has old-year resources but no current-Semester items.
    MATH remains on Subject Home with "Belum ada materi".
[ ] Click empty MATH. Contextual empty state appears (no unrelated cards).
[ ] Return to mapel. Original class preference remains active.
[ ] A class/subject with Semester 1 material shows actual count.
[ ] Blank Semester materials count and display in both Semester 1 and 2.
[ ] Open Saring Materi: Bab/Topik/Jenis only show current-period options.
[ ] Shared grade like "9 AE - 9 MQ" remains visible for both classes.
[ ] Sorting newest, search uploader, AND query (e.g. review; Sony),
    pagination, and ResourceCard external links still work.
[ ] Reload, switch saved classes, and verify active class persistence.
[ ] Browser Console shows no fatal errors.

NOTE
----
A subject that has NEVER appeared in MASTER for that class cannot be inferred
from the database. To show it, supply a verified official subject catalog via
src/data/subjectCatalog.ts. The optional config exists, but is not populated
with guessed school subjects.

No Apps Script re-deployment or Google Sheet schema migration is required for
this frontend-only release.

NEXT — NOT INCLUDED
-------------------
V3.5.2: "Materi Tahun Lalu" final-card offer, independent new tab and historical
context controls (class, subject, year, semester).
V3.5.3: footer navigation back to Subject Home.
V3.5.4: full-library free search.
