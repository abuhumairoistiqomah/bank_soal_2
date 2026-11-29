NEO ILMA — SUBMISSION PORTAL ACCESS PIN (V3.7.2p)
===================================================

WHAT CHANGED
------------
- First load shows a locked, mobile-friendly PIN gate.
- Enter the six-digit PIN supplied by the administrator.
- PIN verification occurs on the Apps Script server; browser code does NOT
  contain the PIN. An opaque six-hour access token is saved in sessionStorage
  for this tab, not a persistent account or cookie.
- Bootstrap, single HTML-form file upload, multi-file upload, Quick Link,
  Batch, route preview, and My Submissions require a valid access token.
- Session timeout asks the teacher to enter the PIN again.
- Existing Admin Review PIN remains separate and unchanged.
- NEO_ILMA_REVISION tracking from V3.7.2 remains unchanged.
- No database schema changes and no changes to NEO ILMA React/Vercel.

PIN CONFIGURATION
-----------------
The PERSONAL Code.gs includes the chosen temporary portal PIN under
CONFIG.SUBMISSION_ACCESS_PIN. To rotate it without editing Code.gs,
set Apps Script > Project Settings > Script Properties:
   Key: NEO_ILMA_SUBMISSION_PIN
   Value: <your new six-digit PIN>
Script Properties takes precedence over the CONFIG fallback.
NOTE: If the property already exists with a different value, it overrides
      the PIN in Code.gs. Verify it if login rejects the expected PIN.

DEPLOYMENT
----------
1. Back up the current Submission Portal Apps Script first.
2. Replace Code.gs, Index.html, Styles.html, Scripts.html from PERSONAL ZIP.
3. Deploy > Manage deployments > Edit > New version > Deploy.
4. Open the /exec URL in a private browser window.
5. Enter the temporary teacher PIN (not the Admin Review PIN).

MANUAL TESTS
------------
1. Wrong PIN → cannot open portal.
2. Correct PIN → portal opens, dropdowns bootstrap normally.
3. Submit Quick Link → PENDING as before.
4. Upload one PDF → file upload works, SUBMISSIONS PENDING.
5. Upload 2 files → both follow existing upload flow.
6. Batch add → staging PENDING.
7. My Submissions → displays as before.
8. Admin Review with its own PIN → approve/reject still works.
9. Reload same tab → uses session while valid.
10. Open incognito/new browser window → PIN required again.
11. No new revision on PENDING, revision changes on approval as in V3.7.2.
12. Inspect browser Console and Apps Script Executions for errors.

LOCAL TESTS
-----------
node --check Code.gs  # Apps Script .gs may need to be copied to .js
node tests/test_revision_integration.mjs
node tests/test_portal_pin_gate.mjs

LIMITATIONS (IMPORTANT)
-----------------------
This is a temporary shared-PIN gate, not identity verification. Teachers
share one PIN; it can be forwarded or guessed, and there is no per-teacher
revocation or comprehensive rate limiting. Other legacy scanner/admin
Apps Script functions may still need independent server-side authorization;
this patch only guards normal submission entry points and Bootstrap.
Web-app deployment access (Anyone / domain / signed-in users) still matters.
Do not treat this PIN as strong protection for public file uploads.

PACKAGING
---------
PERSONAL ZIP retains existing Spreadsheet ID and Admin PIN. KEEP PRIVATE.
SHAREABLE ZIP blanks Spreadsheet ID, Admin PIN and portal PIN; configure
secrets before using. PATCH ZIP includes code changes and is also PRIVATE.
