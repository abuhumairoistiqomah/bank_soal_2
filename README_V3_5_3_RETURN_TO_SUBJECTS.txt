NEO ILMA V3.5.3 — BOTTOM SHORTCUT: KEMBALI KE DAFTAR MAPEL
============================================================

Scope
-----
Only the parent resource navigation has been changed. Historical Explorer,
Academic Year/Semester data, backend, and V3.5.2 offer-card behavior are kept.

Behavior
--------
1. Every selected subject now has one consistent bottom navigation section:
     Kembali ke Daftar Mata Pelajaran
   It is placed AFTER the resource cards and the pagination controls.

2. The bottom navigation is available on:
   - results with one page of materials
   - results with several pages (every page)
   - subjects with no materials in the active semester
   - searches/advanced filters that yield zero results

3. Clicking it:
   - keeps the active class and selected academic year
   - resets subject, chapter, topic, type = All
   - clears search query
   - resets manual sort to newest
   - collapses the advanced filter panel
   - displays Subject Home
   - scrolls to Subject Home below the sticky header
   - focuses the Subject Home heading for keyboard / screen-reader users

4. The existing top 'Ganti Mata Pelajaran' uses the same handler.
   The duplicate return button inside the no-materials notice was removed.
   The one consistent footer now covers that case.

Not included
------------
- Free Search shortcut (V3.5.4)
- New backend / spreadsheet / Apps Script changes
- Automatic data sync changes

Manual acceptance tests
-----------------------
1. Choose 5 Inter, then MATH; scroll to the bottom, use the button.
   Expected: Subject Home appears, page scrolls to Subject Home,
   active class remains 5 Inter.

2. For more than 24 resources, choose page 2, press the bottom button.
   Expected: Subject Home, class preserved; no page-2 card remains visible.

3. Search a nonsense term (0 results), press the bottom button.
   Expected: Subject Home; search query is cleared.

4. Choose a subject with no materials; press bottom button.
   Expected: Subject Home; no duplicated bottom/inline shortcut.

5. Choose a Chapter/Topic/Type, change sort; press the button.
   Reopen the subject. Expected: no filters/search remain; sort is newest.

6. Check V3.5.2 offer card: still last cell on last resource page,
   and clicking it still opens historical search in a NEW browser tab.

7. Verify URL no longer includes subject/chapter/topic/type/q/sort after return.
   Class remains in URL.

8. Verify on mobile (narrow width), keyboard Tab/Enter, sticky header offset,
   and prefers-reduced-motion behavior.
