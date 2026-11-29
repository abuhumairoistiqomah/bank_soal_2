# NEO ILMA V3.7.2g — Vercel ESM Import Fix + PIN restored

## Why this release exists

Production Vercel log from 2026-11-29:

```
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/var/task/src/utils/resourceMetadata'
imported from /var/task/api/worksheets.js
```

The previous TypeScript endpoints used extensionless relative imports. After Vercel
transpiled them into Node.js ES modules, Node could not resolve those paths.
The independent `/api/health` endpoint was healthy because it did not import
those dependencies. This is a module-resolution problem, not an error caused by
color-coded resource cards or a failure of the separate Submission GAS portal.

## Code changes

- `api/worksheets.ts` imports its backend utilities through explicit `.js`
  specifiers. All transitively imported server-side utilities use the same
  convention. **No change to resource filters, response payloads, or cache.**
- `api/submission-access.ts` uses `.js` for its server-only PIN verifier, fixing
  the analogous Node ESM startup failure on the teacher endpoint.
- `src/components/SubmissionPortalDialog.tsx` restores the PIN input and the
  verified flow from V3.7.2e. The browser calls `POST /api/submission-access`
  and only receives the GAS Web App URL after valid PIN verification. The link
  opens in a new tab after a user click (avoids browser popup blockers).
- The direct browser-side portal URL helper has been removed; no PIN is put
  into the React bundle. The legacy V3.7.2f behavior is intentionally reversed.
- `/api/health` and local Express health version now report `3.7.2g`.

## Temporary PIN and limitations

The PERSONAL server-side fallback PIN is the temporary value agreed with the
school. If `SUBMISSION_ACCESS_PIN` exists in the hosting environment, it takes
precedence; set it to the same agreed value. Keep it out of `VITE_` variables.

**This is a navigation gate, not full protection of the GAS URL.** Anyone who
already knows the `/exec` address can still open it directly, so the GAS portal
should also authenticate or request its own access PIN. In particular, the
homepage PIN by itself does not prevent direct uploads to the separate GAS Web App.

The SHAREABLE package contains **no PIN fallback and no configured production
GAS URLs**. It requires the corresponding server environment variables.

## Deploy

1. Back up the currently deployed project. Use the PERSONAL full source ZIP for
   AI Studio/Vercel; do **not** replace or embed the separate GAS `Code.gs`.
2. Install project dependencies, run `npm test` and `npm run build`, and deploy
   as a **new Vercel deployment**. Verify Vercel recognizes `/api/worksheets`
   and `/api/submission-access` as functions.
3. Open `/api/health`: expect `"version":"3.7.2g"`.
4. Open `/api/worksheets?view=metadata`: expect JSON with `success:true` and
   metadata. On upstream failure, expect a structured JSON error, not a Node
   `ERR_MODULE_NOT_FOUND` invocation crash.
5. Select `Portal Guru` or open `/submission`. The PIN field should appear.
   Wrong PIN -> HTTP 401; correct PIN -> trusted GAS `/exec` link and tab.
6. Verify the existing parent homepage, Free Search, Historical Journey,
   green/cream resource cards, Smart Cache, and manual refresh.

**Important:** `/api/health` only confirms that the function runtime boots.
It does not prove the Google Apps Script data source is reachable. If the
metadata request still fails, check Vercel logs for the **new** error after
confirming the health version is `3.7.2g`.

## Tested locally in this release

- Real Node.js ESM import loading of transpiled `/api/worksheets` and
  `/api/submission-access`, including all transitive dependencies.
- Mocked GAS metadata, scoped class matching, invalid filter, outage response,
  PIN correct/incorrect, non-POST and unsafe redirect behavior.
- 96 main flows; 5 Contextual API; 18 Contextual Fetch; 34 Smart Cache; 22
  Revision Protocol; 41 purpose-color tests; 15 submission entry tests;
  13 PIN message tests; 12 API diagnostics; 11 new Node ESM/PIN tests;
  4 V3.7.2f resource handler tests, plus other structure tests.
- Transpile/syntax scan of 61 TS/TSX source files: no syntax errors.

`npm run build` was **not** verified locally: installing npm dependencies timed
out in the work environment. Testing in the user's AI Studio/Vercel project
remains necessary before marking this release production-verified.

No `.env.local` existed in the provided V3.7.2f source; none was fabricated.
