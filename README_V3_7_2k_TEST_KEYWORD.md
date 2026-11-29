# NEO ILMA V3.7.2k — Test Keyword for Exam Lavender Cards

## Baseline and scope
Derived directly from **V3.7.2j** (PERSONAL / SHAREABLE), with one small classifier extension. No frontend layout, API, Google Apps Script, submission PIN/link, caching, or deployment configuration changes.

## New exam keyword
Detect `test` and `tests` as **complete words**, case-insensitively. Supports `pretest`, `posttest`, `pre-test`, and `post test`, alongside existing STS/ASTS, SAS/ASAS, SAT/ASAT, and Try Out variants. Match existing fields `Type`, `Task_Name`, `Topic`, `Chapter`. Examples: `Test`, `Math Test`, `Test Review`, `Pre-Test`, `POSTTEST` get lavender.

Avoid false matches: `contest`, `testing`, `testimony`, `Saturday`, and `Sasaran` are not lavender unless another real exam term appears. A simple `Test` title is lavender even when the source means a short class assessment; this is the user's requested visual convention, not an official exam classification.

**Purpose remains separate:** `Worksheet Test` shows lavender + **Untuk Dikerjakan**. `Learning Material Test` shows lavender + **Untuk Dipelajari**. `PDF Test` is lavender without inventing an activity if no purpose is known.

## Verification
- `node scripts/test_v3_7_2j_exam_cards.mjs` (existing test runner extended with Test variants, still included by `npm test`)
- `npm run test:vercel-esm`
- `npm test` and `npm run build` in an environment with dependencies installed
- Preview with one Test, one regular worksheet, one module, and one false-positive example

## Deployment
Use the PERSONAL full source to import in AI Studio, or apply PATCH to **V3.7.2j only**. SHAREABLE keeps blank private PIN and portal URL values. Full-source archives retain all baseline settings unchanged. Remember: these are display-only rules, not mandatory homework instructions.
