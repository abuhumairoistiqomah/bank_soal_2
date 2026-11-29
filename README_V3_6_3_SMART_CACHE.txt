NEO ILMA V3.6.3 — SMART CACHE & FETCH OPTIMIZATION
=================================================

Baseline: V3.6.2 Contextual Fetch, user verified 12/12.

SCOPE
-----
This update changes the browser caching/request layer only.
No Google Sheet schema or Apps Script deployment is required.
Vercel + local Express API contracts and routing remain unchanged.

1. CACHE PER CONTEXT (src/utils/smartCache.ts)
------------------------------------------------
Versioned localStorage namespace: neo_ilma_smart_v363:
Cache identities include exact:
  - GAS source URL
  - cache kind (scoped daily/history, metadata, Free Search full)
  - active context (class, Academic Year, Semester)
No entry is reused for a different source/class/period.

2. STALE-WHILE-REVALIDATE / FRESHNESS
------------------------------------
Within the same local clock hour and <60 minutes old: use fresh cache immediately,
without making a redundant data request. Manual Refresh always revalidates.
At the next hour (or upon returning to a suspended mobile tab), revalidate.
If cached data exists, keep it displayed during revalidation; do not blank cards.
If the request fails, retain the last-known-good cached view and identify it
as "Menampilkan data tersimpan". The UI now labels the timestamp as
"Terakhir tersinkron", NOT the latest teacher-upload timestamp.

Maximum retained ages (hard expiry):
- Daily/class/period rows: 7 days
- Metadata/subject catalog: 14 days
- Entire Free Search collection: 3 days (if it fits cache size cap)

3. BOUNDED STORAGE
------------------
Max 14 smart-cache entries across all contexts (LRU via access index).
Total payload size <= 1,600,000 UTF-16 characters (~3.2 MB).
Any single payload above 1,300,000 characters is NOT stored locally.
On storage quota pressure, smart cache entries are evicted; other localStorage
keys including neo_ilma_family_classes_v1 are NEVER deleted by the pruner.
Legacy V3.6.2 scoped/metadata caches and prior V5 full cache can still be read
for migration/fallback, and are removed as their equivalents are successfully
stored in V3.6.3. Old legacy caches not yet reused may remain until cleaned up
by the browser/user; new namespace itself has strict limits.

LARGE FREE SEARCH CAVEAT:
If the complete collection exceeds the single-entry size cap, Free Search
still works normally ONLINE, but this large payload is not newly persisted
as a smart cache entry. An already-existing legacy full cache may remain usable
until it expires. Future server-side global search/pagination can reduce it.

4. NETWORK DEDUPLICATION (src/utils/requestDeduper.ts)
-----------------------------------------------------
Identical concurrent API requests in the same browser tab share one Promise.
- Resource requests keyed by full endpoint including source/context
- Metadata requests keyed independently
- Promise removed after success OR failure (later retries work)
- Manual refresh while auto-refresh is running joins the same request
- Different classes/periods can fetch independently
- Late responses cannot overwrite newer class/period/GAS-source state

5. UNCHANGED INTEGRATIONS
-------------------------
- V3.5 parent class selection and Subject Home
- Subject Catalog: mapel without current-semester resources remains listed
- Semester blank/general material remains universal
- Shared-grade rows belong to BOTH target classes
- Historical Journey with its independent year+semester requests
- Free Search still operates over full collection
- Statistics still use global lightweight metadata
- Same UI placement of Pencarian Bebas and bottom statistics
- Existing Vercel API and Apps Script remain unchanged

MANUAL ACCEPTANCE TESTS
-----------------------
A. Pick 2 Inter, then 5 Inter, then 2 Inter. Returning to 2 Inter
   within the same hour should show resources immediately from cache;
   Network should NOT fetch the same current scope again if fresh.
B. Manually click Refresh. Network MUST fetch despite fresh cache.
C. Go to another class while a previous API request is pending.
   Data from old class must never flash on screen.
D. Check DevTools > Application > Local Storage for keys beginning
   neo_ilma_smart_v363:. Other family preference keys must remain.
E. After changing local hour, or returning to a dormant tab later,
   revalidation occurs. Existing materials remain visible while loading.
F. Simulate offline after a successful online load and reload.
   Material cached within hard expiry remains available, with a
   "Menampilkan data tersimpan" status. Then restore connection.
G. Subject Home still lists subjects with ONLY historical-year resources.
H. Historical tab: changing year/semester requests correct contextual rows.
   Search/sorting alone do NOT trigger network requests.
I. Free Search still searches across all classes and years.
J. Shared grade and blank Semester material still behave identically.
K. Change GAS source in Settings: rows from prior source must not appear
   under the new source even if the class/period names are identical.
L. npm test && npm run build; verify no red browser Console errors.

TESTING
-------
Automated added tests:
  scripts/test_v3_6_3_cache.ts
  scripts/test_v3_6_3_structure.mjs
Existing tests preserved (package.json test appends these checks).
This environment lacks installed React/Vite packages, therefore full npm build
is NOT marked as verified. Perform it on the user's working machine.

FILES CHANGED
-------------
src/App.tsx
src/components/DataFreshnessBar.tsx
src/utils/smartCache.ts  (new)
src/utils/requestDeduper.ts  (new)
scripts/test_v3_6_3_cache.ts  (new)
scripts/test_v3_6_3_structure.mjs  (new)
package.json
README_V3_6_3_SMART_CACHE.txt  (new)

DEPLOY
------
Replace frontend source (full ZIP), install dependencies on your usual
machine, run npm test / npm run build, then deploy frontend normally.
No GAS or Sheet migration is needed.
