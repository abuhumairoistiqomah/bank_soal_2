# NEO ILMA V3.7.1 — Production architecture audit

Baseline: **V3.6.3 original**, explicitly confirmed to run in AI Studio. No changes were carried forward from the rolled-back V3.6.3a.

| Finding | Evidence from current source | Risk | Next work |
|---|---|---|---|
| Public `url` query parameter on proxy | `api/worksheets.ts`, `server.ts` | A caller can cause backend fetch of a supplied URL, creating an SSRF/security risk | V3.7.2: validate URLs with a migration-aware allowlist; test custom source settings |
| GAS reader always scans MASTER for resources | `Code.gs` `getWorksheets()` uses `getDataRange().getValues()` | Repeated user requests reprocess entire sheet | V3.7.3: revision-triggered server caching/upstream filtering; avoid unnecessary calls |
| Existing browser uses hourly refresh | `src/App.tsx` + `src/utils/smartCache.ts` | New approvals may appear after the next scheduled check | Keep stable until revision correctness proven; manual Refresh available |
| Data revision has no universal writer today | Separate Submission Portal, scanner, manual edits | Could falsely claim “unchanged” | Revision endpoint defaults to `ready=false`; instrument all writers first |
| Current cache may be last-known-good data | `smartCache.ts` and `App.tsx` | Timestamp of successful fetch is not timestamp of teacher upload | Label sync correctly; do not infer teacher upload time from cache timestamp |
| GAS endpoint/Express and Vercel process response differently on errors | `api/worksheets.ts`, `server.ts` | Local/AI Studio behavior can diverge | Add parity tests and align response contracts carefully |
| Shared grades, blank Semester, historical resources | `contextualApi.ts`, `resourceMetadata.ts` | Naive optimization can lose data in Subject Home | Keep shared-grade and universal-Semester regression tests |
| Parent class preferences and cache share localStorage | `classPreferences.ts`, `smartCache.ts` | Poor cleanup could delete class selections | Preserve namespaces, limits, and migration tests |

## Important scope guard

**Do not switch the frontend to revision polling in V3.7.1.** The writer coverage is not ready. All V3.6.3 refresh and cache behavior must remain intact. The new endpoint is diagnostic and opt-in only.

## Rollout gates

1. V3.7.1: safe read-only revision contract and audit (this source).
2. V3.7.2: inspect live writers and add revision hooks across all MASTER mutation paths.
3. V3.7.3: verify end-to-end revision accuracy and reduce network calls, with AI Studio compatibility checks.
4. V3.7.4: security hardening and endpoint/caching parity tests; production release.
