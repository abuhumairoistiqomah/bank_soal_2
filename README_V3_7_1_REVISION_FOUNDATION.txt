NEO ILMA V3.7.1 — DATA REVISION CONTRACT & PRODUCTION AUDIT
===========================================================

BASELINE
--------
V3.6.3 ORIGINAL Smart Cache (safe in AI Studio), NOT V3.6.3a.

WHAT CHANGED
------------
- Added optional ?view=revision diagnostic to Vercel and Express APIs.
- Added optional doGet ?view=revision to the read-only Code.gs.
- Introduced strict revision payload validation and fail-closed unavailable status.
- Added optional setupNeoIlmaRevisionTracker() in Code.gs.
- Added audit, integration plan, and a separate non-installed writer hook example.
- Added tests to npm test.

WHAT DID NOT CHANGE
-------------------
- NO App.tsx / React component / stylesheet changes.
- NO changes to V3.6.3 cache behavior, TTLs, refresh schedule, or request deduplication.
- NO new browser polling calls.
- NO automatic MASTER writes or schema changes.
- NO changes to historical, free search, or Subject Home.

CRITICAL
--------
The revision check is READ-ONLY and NOT ACTIVE FOR CACHE SKIPPING YET.
It must return ready=false until EVERY MASTER writer updates the shared
revision marker after a successful commit, including approval, scanner,
and manual edits/deletes. Otherwise a version check could wrongly say
that data has not changed.

The actual Submission Portal writer is NOT included in this reader app.
Its active code must be inspected/integrated separately before enabling.

DEPLOYMENT
----------
1) Replace frontend/backend source with full project ZIP, build and test
   it in AI Studio before any production rollout.
2) Vercel API can be deployed independently. Existing views stay unchanged.
3) OPTIONAL: update the read-only Apps Script Code.gs (new deployment
   version) to enable lightweight /exec?view=revision. Without this,
   the old GAS will return the full array for ?view=revision, so do
   NOT poll the new endpoint against an old GAS deployment.
4) OPTIONAL: run setupNeoIlmaRevisionTracker() from the GAS editor.
   This creates NEO_ILMA_REVISION with Complete_Coverage = FALSE.
5) NEVER set Complete_Coverage = TRUE until all writers are integrated.

TEST
----
npm test
npm run build
AI Studio simulation

Manual probes:
GET /api/worksheets                   => old normal response
GET /api/worksheets?view=metadata     => old metadata response
GET /api/worksheets?view=revision     => ready=false (until complete)
GET /api/worksheets?view=revision&class=2%20Inter => HTTP 400

IMPORTANT DOCUMENTATION
-----------------------
docs/V3_7_1_REVISION_CONTRACT.md
docs/V3_7_1_WRITER_HOOK_EXAMPLE.txt
docs/V3_7_1_PRODUCTION_AUDIT.md

NEXT
----
V3.7.2: inspect and instrument actual MASTER writers, complete the audit,
and test revision correctness before any change to the existing client cache.
