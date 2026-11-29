# NEO ILMA V3.7.2g PATCH (relative to V3.7.2f PERSONAL)

Changed or added files: 19
Deleted obsolete files: 2

## Removed files (delete these manually after applying patch)

- `scripts/test_v3_7_2f_direct_gas_link.mjs`
- `src/utils/teacherPortalLink.ts`

## Why deletion matters

`src/utils/teacherPortalLink.ts` held the directly accessible GAS URL for the insecure V3.7.2f flow. The new UI does not use it.
The old `test_v3_7_2f_direct_gas_link.mjs` asserted the behavior explicitly rejected in V3.7.2g.

## Changes

- `README.md`
- `README_V3_7_2f_STABLE_SUBMISSION_LINK.txt`
- `README_V3_7_2g_VERCEL_ESM_PIN_RESTORE.md`
- `api/health.ts`
- `api/submission-access.ts`
- `api/worksheets.ts`
- `package.json`
- `scripts/test_submission_entry.mjs`
- `scripts/test_v3_7_2d_api_diagnostics.mjs`
- `scripts/test_v3_7_2e_submission_response.mjs`
- `scripts/test_v3_7_2f_resource_handler.mjs`
- `scripts/test_v3_7_2g_esm_and_pin.mjs`
- `server.ts`
- `src/App.tsx`
- `src/components/SubmissionPortalDialog.tsx`
- `src/utils/classConfig.ts`
- `src/utils/resourceFilters.ts`
- `src/utils/resourceMetadata.ts`
- `src/utils/smartContext.ts`

Back up the project and apply files with identical relative paths. The existing Google Apps Script Submission Portal should NOT be replaced.
