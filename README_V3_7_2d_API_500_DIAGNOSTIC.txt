NEO ILMA V3.7.2d — Resource API HTTP 500 Diagnostics
=====================================================
Baseline: V3.7.2c PERSONAL (green action / cream study cards).

FACTS VERIFIED FROM SOURCE
- The V3.7.2c color release did not change api/worksheets.ts, server.ts,
  or the Resource API contract relative to V3.7.2b.
- The Vercel Resource handler returns JSON/HTTP 200 when it handles upstream
  failures. A raw HTTP 500 can occur in infrastructure before this handler
  returns (function runtime/startup, execution timeout, routing, etc.).
- The exact cause in the user's deployed AI Studio/Vercel environment cannot
  be established without the server's deployment log or a response trace.

CHANGES
- Better client error details for HTTP 500: a safe explanation plus next steps,
  and displays the API's JSON error field if supplied.
- Adds independent GET /api/health handler for Vercel and retains Express health.
  This endpoint does NOT verify GAS, so a 200 is not proof that MASTER loads.
- The optional Express teacher PIN route is lazily imported. An issue with
  the route's code does not prevent the resource API from starting.
- ALL prior caching, filtering, display, PDF semantics, PIN and URL remain intact.
- No modifications to the Google Apps Script source or MASTER sheet.

DETERMINE THE CAUSE IN REAL DEPLOYMENT
1. Visit https://<your-app-domain>/api/health (or AI Studio preview /api/health).
   If it also returns HTTP 500, inspect function/server startup logs.
2. Visit /api/worksheets?view=metadata in a new tab. If health is OK but
   metadata fails, inspect Google Apps Script URL, response, latency and quotas.
3. In browser DevTools > Network select the failing /api/worksheets request;
   capture HTTP status, response text, timing, and your deployment's function logs.
4. If a cached set of worksheets is displayed, do not clear browser storage
   during investigation: it is your last-known-good offline copy.

REAL-WORLD VERIFICATION STILL REQUIRED
npm test ; npm run build ; run AI Studio preview ; GET /api/health ; load
class + subject ; Free Search ; check parent card colors ; Portal Guru PIN.
A 200 from health and syntax/regression tests do not prove deployment stability.
