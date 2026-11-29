NEO ILMA V3.5.4 — PENCARIAN BEBAS (NEW TAB)
=================================================

Source baseline: V3.5.3_return_to_subjects, user verified 8/8 scenarios.
Frontend-only change. No Google Sheets schema change, no Apps Script redeploy needed.

What the parent sees
--------------------
At the very BOTTOM of each selected-subject resource view, AFTER the existing
blue "Kembali ke Daftar Mata Pelajaran" shortcut, a visually contrasting card
appears:

- Dark slate / indigo / violet gradient
- Badge "MODE EKSPLORASI"
- Clear description: not restricted to the family's everyday class
- Amber CTA "Buka Pencarian Bebas" + new-tab icon
- Explicit note: "Membuka tab baru · tidak mengubah kelas anak"

The action is an actual link with target="_blank" and rel="noopener noreferrer".
It opens only on a direct user interaction.

New standalone route
--------------------
?mode=free

This is a dedicated full-page explorer, intentionally separate from:
- Normal parent daily dashboard (no mode param)
- Historical Learning Journey (?mode=history)

Free search defaults:
- Academic Year = Semua Tahun Ajaran
- Kelas = Semua Kelas
- Mata Pelajaran = Semua Mata Pelajaran
- Semester = Semua Semester
- Sort = Terbaru — ID terbesar
- Search = empty

Controls:
- Academic Year: data-driven options from MASTER
- Class: every canonical school class, shared grades respected
- Subject: dynamically available in chosen period/class
- Semester: All, 1+blank, 2+blank
- Search: uploader/title/etc. and multiple semicolon-separated AND keywords
- Sort: newest, oldest, title, chapter/topic hierarchy
- Advanced filter: Chapter -> Topic -> Type
- Reset and contextual empty state
- Pagination: 24 resource cards/page
- URL is updated only inside the explorer tab, supporting reload / sharing

Important data rules:
- Blank Semester = general resource, included in either Semester 1 or 2
- Invalid Semester (such as 3) is excluded from global explorer results,
  consistent with V3.5.1/V3.5.2 data-quality policy
- Year "All" includes records whose year is intentionally blank
- ID numeric order is a proxy for submission order, not a confirmed lesson date

Family-state isolation
----------------------
App.tsx skips localStorage family-class writes when mode=free OR mode=history.
A class query parameter in these auxiliary modes NEVER updates activeClass.
The original tab retains selected class, subject, filters, and scroll position.

Regression coverage
-------------------
- 96/96 logic tests PASS (including 16 V3.5.4 cases)
- 11/11 V3.5.3 structure checks PASS
- 14/14 V3.5.4 structure checks PASS
- 44 TS/TSX/JS syntax transpilation checks PASS
- Apps Script Code.gs syntax PASS
- zip integrity checks PASS

Production build and real-browser verification are required locally, since
React/Vite dependencies are not installed in this authoring environment.

Manual acceptance checklist
---------------------------
[ ] Open class > subject > scroll to bottom.
[ ] Blue "Kembali" shortcut appears FIRST.
[ ] Distinct dark "Mode Eksplorasi" card appears AFTER the blue shortcut.
[ ] Click "Buka Pencarian Bebas" => new browser tab.
[ ] Original tab keeps class, subject, filters and scroll position.
[ ] New tab opens with ALL years/classes/subjects/semesters selected.
[ ] Search by uploader, e.g. "review; Sony", works across entire bank.
[ ] Restrict class/year/subject/semester; results update accurately.
[ ] Shared resource such as "9 AE - 9 MQ" appears for either class.
[ ] Semester blank resource appears in both Sem 1 and Sem 2.
[ ] Sorting, advanced Chapter/Topic/Type, pagination and reset work.
[ ] Refresh free tab => chosen filters restored via URL, main tab unaffected.
[ ] Historical offer still opens its independent history tab.
[ ] Run npm install, npm run lint, npm run build, npm test locally.
[ ] No runtime errors in browser Console.

Changed files
-------------
NEW     src/utils/freeSearch.ts
NEW     src/components/FreeSearchExplorer.tsx
NEW     src/components/FreeSearchShortcut.tsx
MOD     src/App.tsx
MOD     src/components/WorksheetList.tsx
MOD     scripts/test_cases.ts
NEW     scripts/test_v3_5_4_structure.mjs
MOD     package.json
NEW     README_V3_5_4_FREE_SEARCH.txt
