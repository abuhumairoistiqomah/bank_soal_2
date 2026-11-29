NEO ILMA V3.5.2 — HISTORICAL LEARNING JOURNEY
================================================
Base: NEO ILMA V3.5.1 (8/8 manual acceptance PASS)

WHAT CHANGED
------------
1. The worksheet grid gets one historical-offer card AFTER the final resource.
   - Multi-page results: card ONLY on the LAST pagination page.
   - One-page results: card at the end of that grid.
   - Subject with zero current-period resources: card appears immediately
     under the 'Belum ada materi' explanation.
   - Zero results caused only by search/filter: no extra misleading offer.
2. Card opens a SEPARATE BROWSER TAB via a real HTML anchor with
   target="_blank" + rel="noopener noreferrer".
3. New dedicated explorer page is activated by ?mode=history, with
   class + subject + previous academic year + all-semesters prefilled.
   Example:
   /?mode=history&class=2+Inter&subject=MATH&year=2025-2026&semester=All
4. Historical Explorer lets parents change:
   - Class (including all classes)
   - Subject (including all subjects)
   - Academic Year (older years from MASTER; previous school year available)
   - Semester: All / 1+General / 2+General
   - Search (including uploader and multi-keyword semicolon AND)
   - Manual sort (newest/oldest/title/hierarchy)
   - Advanced Bab, Topik, Jenis File filters
5. Results continue to use existing ResourceCard and link behavior,
   with 24-per-page pagination.
6. Data class matching respects combined/shared grade values.
7. Invalid resource semester values are not treated as blank/universal.
8. No backend, Sheet, GAS, or API schema change is needed.

CRUCIAL STATE ISOLATION
-----------------------
Historical Explorer does NOT modify 'neo_ilma_family_classes_v1'.
- The main tab's active class and chosen subject remain unchanged.
- Only the history tab's own URL query is updated during filtering.
- The historical tab does not show the class-selection dialog or Subject Home.
- Ordinary main-page URLs continue to use their existing behavior.

TEST RESULTS
------------
75 of 75 automated logic tests PASS: the previous 58 plus 17 for V3.5.2.
TypeScript parser: 40 TS/TSX files, 0 syntax diagnostics.
Historical pure helper strict typecheck: PASS.
Apps Script Node.js syntax check: PASS.
NOTE: A full Vite production build cannot be certified in this environment,
because node_modules (React/Vite) are not installed. Run npm install,
npm run lint, and npm run build in your development environment.

MANUAL ACCEPTANCE (test after deploying frontend)
-------------------------------------------------
01. Open 2 Inter > MATH with >24 resources. First page has NO history card.
02. Go to the last pagination page. Offer card is last grid item.
03. With <=24 resources, offer card is last item on first page.
04. Open an empty subject. 'Belum ada materi' AND offer card show.
05. Click offer card. A NEW tab opens; the original tab is unchanged.
06. New tab has Class=2 Inter, Subject=MATH, previous AY, All semesters.
07. Change year and semester, verify results match MASTER.
08. Semester 1 includes general/blank but NOT Semester 2; reverse for Sem 2.
09. Test shared class rows, e.g. 9 AE - 9 MQ, through both class filters.
10. Test review; Sony and manual sorting.
11. Test Bab -> Topic -> File Type advanced filters.
12. Close new tab. Original class/subject/sort/page still intact.
13. Reload original tab: saved classes unchanged.
14. Ensure changing filters does NOT mix current-year files into history.
15. Test direct historical URL from a fresh browser tab / incognito.

FUTURE SCOPE NOT INCLUDED
-------------------------
V3.5.3 — bottom shortcut back to subject list
V3.5.4 — free search portal
V3.6   — contextual fetch + smaller network payload
