HISTORICAL RELEASE — V3.7.2f is superseded by V3.7.2g. The temporary PIN gate was restored on the NEO ILMA homepage.

NEO ILMA V3.7.2f — GAS PIN as single source of truth + API timeout budget

ISSUE OBSERVED
- /api/health: 200 status ok, check=runtime-only, version=3.7.2d.
- /api/worksheets: HTTP 500 in the user environment.
- Browser PIN on NEO ILMA returned an object/error, while the standalone GAS Submission Portal works.

CHANGES
1) NEO ILMA no longer makes a second POST /api/submission-access for the teacher entry.
   The Portal Guru action opens the already-deployed GAS portal via a safe target=_blank link.
   The GAS portal itself must keep its PIN screen enabled; NEVER deploy it without the PIN.
   The typed /submission path now opens a link dialog, then GAS prompts for the PIN.
2) Vercel /api/worksheets no longer makes two consecutive 15s upstream calls.
   One 8s call is attempted; if it fails, the handler returns JSON success:false
   with an error instead of waiting for the hosting platform to terminate it.
   This can mitigate platform-timeout HTTP 500 but does NOT fix a misconfigured GAS reader URL.
3) NO changes to resource colors, cached data, semester rules, portal GAS, App refresh schedule.
4) The old /api/submission-access backend remains for compatibility but is not called by the browser.

IMPORTANT
- Health check being ok does NOT prove other serverless functions work.
- The GAS submission endpoint and the GAS reader endpoint are DIFFERENT deployments.
- To diagnose remaining resource errors, inspect /api/worksheets?view=metadata and
  function logs on the hosting provider. Do not paste secret tokens in public chats.
- No .env.local was available in the base project; none has been invented.
- This release is not yet validated in user's AI Studio or Vercel environment.

MANUAL TEST
[ ] Open Portal Guru -> link in modal -> GAS PIN appears -> correct PIN opens upload.
[ ] /submission -> link modal -> same GAS PIN.
[ ] Parent homepage, subject view, historical explorer, free search still work.
[ ] /api/health -> 200 ok.
[ ] /api/worksheets?view=metadata -> 200 with metadata or an explicit JSON error.
[ ] Check actual Vercel logs if the resource endpoint is still HTTP 500.
[ ] npm run build and npm test after dependency installation.
