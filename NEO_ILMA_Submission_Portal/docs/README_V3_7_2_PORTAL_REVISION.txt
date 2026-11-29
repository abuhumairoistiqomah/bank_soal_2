NEO ILMA V3.7.2 — Submission Portal Revision Integration
=========================================================

BASELINES
---------
Read-only NEO ILMA application: V3.7.1 (AI Studio verified), UNCHANGED.
Submission Portal: latest available Portal AY + Semester package, including
single upload, multi-upload, batch, grade-sharing, and legacy scanner code.

CHANGED CODE
------------
Code.gs
  - Append-to-MASTER approval path now publishes a revision marker only
    AFTER appendRow succeeds and SpreadsheetApp.flush() completes.
  - approveSubmission and approveAllPending return revision success/warnings.
  - Uses shared spreadsheet tab NEO_ILMA_REVISION, compatible with V3.7.1.
  - Creates the tab automatically on the first successful approval if absent.
  - Revision token uses a UTC timestamp plus UUID for distinct values.
  - C2 (Complete_Coverage) is NOT enabled by this release.
  - inspectNeoIlmaPortalRevisionTracker() is a read-only smoke-test helper.

Scripts.html
  - The approval UI now warns admins when MASTER was written but revision
    publication failed. It does NOT encourage unsafe double approval.
  - Existing upload, quick add, multi-upload, batch and review UI unchanged.

Index.html / Styles.html
  - UNCHANGED from the submission baseline.

IMPORTANT: SCANNER IS NOT COVERED YET
-------------------------------------
The legacy scanner's applyReadyLegacyFileImport() writes MASTER via a
separate batch operation. This release only instruments the shared
appendToMaster_ path used by approveSubmission() and approveAllPending().
Manual Sheet edits and other external writers are also not covered.

NEVER set NEO_ILMA_REVISION!C2 to TRUE after V3.7.2.
The V3.7.1 reader SHOULD continue returning ready:false and
reason:coverage_incomplete. This is the correct, safe behavior.

DEPLOYMENT — PORTAL ONLY
------------------------
1. Back up the currently deployed Apps Script Submission Portal.
2. In its Apps Script editor replace Code.gs and Scripts.html (or all four
   active project files with those supplied in this ZIP).
3. Save; Deploy > Manage deployments > Edit > New version > Deploy.
4. Do not redeploy NEO ILMA React/Vercel and do not change the reader
   Code.gs as part of this sprint.
5. Make sure reader and portal point to THE SAME Spreadsheet.

MANUAL VERIFICATION
-------------------
A. Before any approval, the revision tab may not exist yet.
B. Submit a new resource (PENDING): revision must not change.
C. Approve ONE pending resource:
   - New row visible in Sheet1 / MASTER.
   - SUBMISSIONS status APPROVED with MasterID.
   - NEO_ILMA_REVISION tab exists; A2 is a new opaque revision token,
     B2 is an ISO UTC timestamp, C2 is FALSE.
D. Run inspectNeoIlmaPortalRevisionTracker() in the PORTAL editor:
   exists=true; ready=false; reason=coverage_incomplete.
E. Test approve all on at least two fresh pending submissions:
   approved count correct, revision A2 changes; no accidental duplicate.
F. Reject a PENDING submission: revision A2 does NOT change.
G. Try duplicate or invalid Semester: skipped / rejected without A2 change.
H. If marker fails (permission/quota), portal still reports approval
   success and shows a separate revision warning; do not approve again.
I. Reader: GET <READ-ONLY-GAS-EXEC-URL>?view=revision
   ready=false, reason=coverage_incomplete while C2=FALSE.
J. NEO ILMA homepage, cache, refresh policy, historical view and free
   search remain identical to verified V3.7.1.

IMPORTANT: Marker change does NOT mean browsers fetch faster yet.
Frontend revision-aware polling remains DISABLED until all writers
are covered, tested, and production-safe.

LOCAL TEST
----------
In the extracted portal folder:
  node tests/test_revision_integration.mjs

This test executes actual portal approval functions against an in-memory
Google Sheets API, and also executes the V3.7.1 reader on the same
simulated workbook. This is NOT a real Google Sheets/AI Studio test.

PRIVACY
-------
The PERSONAL zip retains the existing private Portal configuration,
including any Admin PIN and configured Spreadsheet ID. Do NOT share it.
The SHAREABLE zip blanks those fields and requires reconfiguration before
admin approvals can work. Never share the PERSONAL package with parents.
