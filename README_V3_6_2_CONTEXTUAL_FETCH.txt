NEO ILMA V3.6.2 — CONTEXTUAL FETCH + LIGHTWEIGHT METADATA
========================================================

Baseline: V3.6.1 (8/8 user acceptance tests PASS).

NEW CONTRACT
------------
1) GET /api/worksheets
   Legacy/full dataset (unchanged; also used by Free Search).

2) GET /api/worksheets?class=2%20Inter&year=2026-2027&semester=1
   Resource rows from the active class + year + semester 1 OR truly blank
   semester. Joined/multiple grade memberships work as before.

3) GET /api/worksheets?view=metadata
   Small, independent payload with no individual resource rows or links:
   {
     "success": true,
     "metadata": {
       "version": 1,
       "totalResources": number,
       "totalClasses": number,
       "totalSubjects": number,
       "totalChapters": number,
       "totalTopics": number,
       "classCounts": {"2 Inter": number, ...},
       "subjectsByClass": {"2 Inter": ["MATH", "SCIENCE"], ...},
       "academicYears": ["2026-2027", "2025-2026", ...]
     }
   }

PARENT JOURNEY
--------------
- On initial parent load, fetch metadata independently of the class resource
  request. Parent resources are fetched only for the active family class,
  current academic year and current semester.
- With no active class, skip resource fetching (metadata can still load).
- Subject Home merges all-time subject names from metadata with counts from
  the current period's resource rows. A subject with no current materials still
  appears with the "Belum ada materi" label.
- Statistics and Browse by Program use global aggregate metadata rather than
  counts derived from the scoped resource response.
- Class switches invalidate obsolete response tokens so slow older requests
  cannot overwrite the newly selected class.

HISTORICAL TAB
--------------
- Opens in a separate tab as before.
- Uses metadata to offer all valid historical school years and all known
  subjects for the selected class.
- Fetches resource rows for the selected class + year + semester.
- Changing subject, chapter, keyword, sort, or page is purely client-side;
  changing class, year, or semester triggers a new context request.
- Explorer remains mounted while changing period; user-selected filters are
  not reset by a loading screen.
- Does not write family class preferences.

FREE SEARCH
-----------
- Deliberately keeps GET /api/worksheets without class/year/semester filters.
- Global cross-year and cross-class exploration remains available; it is a
  separately opened tab and does not alter the active family class.

CACHE & FRESHNESS
-----------------
- Legacy full cache v5 is read/written by Free Search only.
- Scoped parent/historical responses are isolated by source + scope, with a
  minimal last-known-good fallback. Full cache optimization/eviction policy is
  deferred to V3.6.3.
- Metadata has a separate cache per GAS source. Live data is requested on page
  open; hourly refresh remains in place.

HONEST LIMITATION
-----------------
V3.6.2 reduces the number of worksheet rows sent FROM THE PROXY TO THE
BROWSER for daily learning and historical browsing. The Apps Script /exec
endpoint is still legacy and sends the full collection TO THE PROXY; therefore
upstream server work and GAS-to-proxy network transfer are not yet reduced.
Free Search intentionally transfers the full set to the browser.
A metadata request and a scoped resource request may each separately fetch the
full GAS dataset (until upstream consolidation/aggregation is implemented).

DEPLOYMENT
----------
- Replace full source and deploy to Vercel (or build local Express).
- No Google Sheet schema change.
- No Apps Script update required in this stage.
- Existing routes and query params remain backwards compatible.
- Run `npm install`, `npm test`, and `npm run build` in the deployed workspace.

MANUAL VERIFICATION (V3.6.2)
----------------------------
01. In Network, homepage without active class requests metadata, not full rows.
02. In Network, selected class requests ?class=...&year=...&semester=...
03. Subject Home shows MATH even if only older-year MATH exists, count = zero.
04. Subject Home counts current semester plus blank/general semester.
05. Switching class refreshes scoped data; no old-class cards flash on screen.
06. Shared-grade resources remain visible for either eligible class.
07. The Stats and Browse by Program counts match the original global catalog.
08. Historical tab year change triggers its own resource request.
09. Historical tab semester change includes general material.
10. Historical keyword/sort filter does not trigger another API fetch.
11. Free Search still loads every eligible resource via unfiltered endpoint.
12. Legacy GET /api/worksheets still works without parameters.
13. Reload & temporary network failure leave known-good per-scope data usable.
14. npm test, npm run build and browser Console have no errors.
