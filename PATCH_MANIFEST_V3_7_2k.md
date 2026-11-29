# NEO ILMA V3.7.2k PATCH — from V3.7.2j ONLY

## Apply these paths at project root (do not change names)
- `src/utils/examPreparation.ts` — extend exam context classifier to whole-word Test/Tests + Pretest/Posttest.
- `scripts/test_v3_7_2j_exam_cards.mjs` — additional positive / negative / purpose tests (same runner remains wired to npm test).
- `README_V3_7_2k_TEST_KEYWORD.md` — documentation and manual verification steps.

No file deletions. No changes to `api/`, `server.ts`, Resource API, Smart Cache, Submission PIN or GAS URL, class filters, or React view components.

For V3.7.2i or earlier: use the full V3.7.2k source instead; this patch requires the lavender feature already present in V3.7.2j.

Test: `node scripts/test_v3_7_2j_exam_cards.mjs`, `npm run test:vercel-esm`, then `npm test && npm run build` where dependencies are installed.
