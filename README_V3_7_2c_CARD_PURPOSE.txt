NEO ILMA V3.7.2c — Resource Card Purpose Colors
=================================================
BASELINE: V3.7.2b Submission Shortcut (PERSONAL or SHAREABLE as applicable).

NEW DISPLAY
- GREEN card and "Untuk Dikerjakan" label for assignments, worksheets, quizzes,
  exercises, homework, LKPD, and practice tests.
- CREAM card and "Untuk Dipelajari" label for learning materials, modules,
  presentation slides/PPT, lesson notes, handouts, books, and learning videos.
- WHITE (neutral) card for items that cannot be classified reliably.

CLASSIFICATION
1. MASTER.Type, when it clearly states learning intent.
2. Task_Name for format-only types (e.g. PDF, DOC, Link).
3. Topic when Type and Task_Name do not signal intent.
4. Otherwise neutral. Do not treat all PDFs as worksheets: PDF is a format.

The original format/type badge is preserved. Card title, class, uploader, year,
link, pagination, search, sorting, API, cache, and submission access are unchanged.
All ResourceCard-based views inherit the same colors: current Subject, History,
Free Search.

TO SET CATEGORY RELIABLY IN MASTER
Use Type = "Worksheet" or "Quizizz" for work; Type = "Learning Material",
"Modul", or "PPT" for study. File format can be combined, e.g.
"Worksheet PDF" or "Modul PDF". Existing Type = "PDF" remains accepted.

TESTS
npm test (includes 41 new checks), npm run build, and AI Studio Preview.
The entire V3.7.2b baseline is left untouched except for the shared card,
new pure classifier, new tests, docs, and package test command.
