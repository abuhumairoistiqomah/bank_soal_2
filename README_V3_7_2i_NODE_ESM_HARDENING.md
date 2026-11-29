# NEO ILMA V3.7.2i — Node ESM Hardening

## Baseline and scope
Uses V3.7.2h CLEAN FRONTEND as the base. Existing resource colors (green/cream/neutral), local PIN access to a separate Submission GAS portal, resource metadata, cache and student/parent UX are unchanged.

## Root cause and fix
Vercel's isolated TypeScript transpilation emits native JavaScript modules while the project specifies `"type":"module"`. Node's ESM resolver needs explicit `.js` extensions in runtime imports. The existing `api/worksheets.ts` and its transitive dependencies used extensionless imports. This release fixes all runtime imports in the dependency graph and converts two type-only `Worksheet` imports into `import type`.

## Regression guard
`npm run test:vercel-esm` transpiles each API dependency separately (no bundling), imports actual emitted modules under Node ESM, and checks metadata, shared classes, semesters, validation, revision, and HTML upstream failure using mocked fetch. It also checks the secondary `/api/index` entrypoint. This is invoked in both `npm test` and at the start of `npm run build` so future invalid imports fail the build.

## Important: Upstream GAS is a separate issue
The Node module resolution fix cannot make a GAS reader that returns HTML produce JSON. Verify Vercel's `APPS_SCRIPT_URL` points to the MASTER **reader** Web App whose `/exec` responds with a JSON array, not the **Submission Portal** whose `/exec` serves HTML. If metadata reports `Google Apps Script returned HTML instead of JSON`, check source URL, login redirect, deployment version and access. Redeploy Vercel after changing Environment Variables.

## Security note
The homepage PIN is in frontend source and therefore is a convenience gate, not strong protection. A known direct `/exec` URL remains directly accessible; the GAS app is a separate security domain.

## Commands
```bash
npm install
npm run test:vercel-esm
npm test
npm run build
```

## Deployment checks
1. Run `npm run test:vercel-esm` and `npm run build`.
2. Deploy to Vercel and check `/api/worksheets?view=metadata` returns JSON with `success: true`.
3. Test contextual query with `class`, `year` and `semester`.
4. Verify Portal Guru PIN/local link, green/cream cards, Free Search, history, class switching and cache.

## Diff contract
Only 8 existing source files with import/type fixes, `package.json`, and one new test script are modified. Docs are additive. No backend behavior, GAS, data source, frontend, or cache logic changes.
