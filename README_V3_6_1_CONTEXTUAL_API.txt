NEO ILMA V3.6.1 — CONTEXTUAL API CONTRACT + HOMEPAGE REORDER

BASELINE: V3.5.5 STABLE, previously verified by the user.

FEATURE A — HOMEPAGE EXPLORATION CARD
--------------------------------------
The Free Search card on the main dashboard is moved to the VERY BOTTOM
of Subject Home, AFTER the subject cards (and BEFORE bottom statistics).
It only appears on Subject Home, not duplicated inside Resource View.
The existing separate Free Search button beneath the resource return
shortcut remains.
The first-visit class dialog's Free Search link also remains. All such links
open in a new tab and never modify saved classes or the active parent tab.

FEATURE B — BACKWARDS-COMPATIBLE CONTEXTUAL ENDPOINT
----------------------------------------------------
GET /api/worksheets
  -> same legacy full data array in { success, source, data }.
  -> no additional context metadata on the legacy response.

Optional query keys (case-sensitive):
  class     = 5 Inter | 7 AE | 7 MQ | ...
  year      = 2026-2027 (or academicYear=2026-2027)
  semester  = 1 | 2 | All

Examples:
  /api/worksheets?class=5%20Inter&year=2026-2027&semester=1
  /api/worksheets?class=5%20MQ&year=2026-2027&semester=1
  /api/worksheets?year=2025-2026
  /api/worksheets?semester=2

Rules:
  * Filters are ANDed.
  * Class matching handles shared/joined classes without duplicating rows.
  * Semester 1 = Sem 1 + blank/general; Semester 2 = Sem 2 + blank/general.
  * Invalid Semester in MASTER is NOT treated as general.
  * Omitting a parameter or sending All removes that filter.
  * Duplicate/invalid parameters return HTTP 400 with success:false.
  * A scoped response includes optional `context` metadata:
    { class, year, semester, matchedCount, sourceCount, upstreamFiltered:false }
  * No class/year/semester supplied -> legacy response unchanged.
  * Frontend still requests the FULL dataset (not switched yet).

The contract is implemented in both Vercel api/worksheets.ts and local
Express server.ts using src/utils/contextualApi.ts.

BOUNDARY OF V3.6.1
------------------
Filtering currently occurs in the proxy AFTER the proxy has downloaded the
entire Google Apps Script array. Browser response for a scoped request can
be smaller, but GAS -> proxy bandwidth and sheet reads are still full.
Google Apps Script Code.gs was intentionally NOT changed. The optimized GAS
and frontend contextual fetch/cache migration is for V3.6.2 and V3.6.3.

MANUAL API TESTS (substitute deployed project URL)
-------------------------------------------------
1. GET /api/worksheets          -> legacy full JSON array.
2. GET /api/worksheets?class=5%20Inter&year=2026-2027&semester=1
   -> only class/year/semester match, including general/blank semester.
3. GET /api/worksheets?class=5%20MQ&year=2026-2027&semester=1
   -> shared Grade data also available in 5 MQ.
4. GET /api/worksheets?semester=3
   -> HTTP 400 with explicit error.
5. Use app normally: the parent UI has not switched to scoped API yet.
6. Homepage: Free Search appears after subject cards; Resource View retains its
   existing separate CTA without showing two exploration cards together.
7. Free Search, historical, class switching, sorting, old links remain normal.

To run tests:
  npm test
  npm run build

SECURITY NOTE
-------------
This release preserves the legacy optional `url=` source override for
compatibility with the existing Settings Panel. Production hardening of
server-side URL validation is a separate planned task.
