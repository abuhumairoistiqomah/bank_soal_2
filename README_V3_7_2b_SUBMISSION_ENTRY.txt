NEO ILMA V3.7.2b — Portal Guru / Submission Shortcut
======================================================

Baseline
--------
Built on NEO ILMA main app V3.7.1 (the unchanged main app in V3.7.2 bundle).
Separate Submission Portal remains the existing Google Apps Script Web App.
Nothing in MASTER, cache, smart context, revision protocol, or upload/approval
mechanics was modified.

What was added
--------------
- Secondary teacher-only shortcut below Resource View / Subject Home / Stats.
- Submission shortcut inside the first-visit class selection dialog.
- A PIN dialog before opening the existing GAS Submission Portal.
- The PIN is verified server-side via POST /api/submission-access.
- Runs on Vercel (api/submission-access.ts) and local/AI Studio Express server.
- Correct PIN reveals a link to open the GAS /exec page in a NEW tab.
- Direct /submission and ?mode=submission on the main site open the PIN dialog.
- Wrong PIN stays on the main site and never reveals the target URL.
- The PIN is not in any browser/React source.

Temporary school PIN
--------------------
The PERSONAL source has a server-only temporary default PIN matching the
PIN shared by the administrator. For production, set the server environment
variable SUBMISSION_ACCESS_PIN to a new secret six-digit PIN.
The SHAREABLE variant has no default PIN and requires the environment variable.
DO NOT set VITE_SUBMISSION_ACCESS_PIN or any other VITE_ prefixed secret: those
are exposed to the client bundle.

Optional environment variables (on the server, including Vercel Settings)
--------------------------------------------------------------------------
SUBMISSION_ACCESS_PIN=      # Six digits; overrides temporary fallback.
SUBMISSION_PORTAL_URL=     # Deployed Google Apps Script /exec address.

Keep the default Submission Portal URL unless the deployed Web App changes.
The backend checks that it is a script.google.com /macros/s/.../exec URL.

SECURITY LIMITATION (IMPORTANT)
-------------------------------
This PIN only protects the button/redirect on the NEO ILMA main site.
People who know the /exec URL can still visit the separate GAS Web App directly.
Enable and test the separate PIN/access gate in GAS itself (and retain Admin
Approval authentication). A shared six-digit PIN is not identity verification
and there is no comprehensive brute-force/rate limit in this temporary gate.
Do not treat this feature as a replacement for a real authentication system.

Deployment
----------
1. Back up the current main NEO ILMA source and .env.local (if one exists).
2. Import this project as a React/Vite project to Google AI Studio or deploy
   it to Vercel, not as four GAS html/gs files.
3. For Vercel, the new api/submission-access.ts route must be deployed with
   the rest of the project. No Submission Portal GAS source needs replacing.
4. If changing the default PIN, set SUBMISSION_ACCESS_PIN on the server.
5. Run npm test and npm run build in a project with dependencies installed.
6. Smoke-test /submission in AI Studio (and after deployment).

Acceptance
----------
1. Homepage for an existing parent: Portal Guru card is after main learning
   and statistics, not before subject cards.
2. First visit: dialog offers a small Portal Guru button without class selection.
3. Wrong PIN: server returns 401, no portal link.
4. Correct PIN: link shown and opens Web App in a new tab.
5. /submission and ?mode=submission both show the PIN dialog.
6. Learning class, filters, history, search, caching, and revision unaffected.
7. Direct GAS URL still requires its own PIN gate if configured there.
