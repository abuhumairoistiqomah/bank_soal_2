# NEO ILMA V3.7.1 — Data Revision Contract (opt-in)

## Why this is a compatibility-first release

V3.6.3 (original Smart Cache) is the **accepted AI Studio baseline**. V3.6.3a (Exam Season polling) was **rolled back**. V3.7.1 does **not** change the browser refresh interval, cache TTLs, request deduplication, React application, or any component. No extra request is made by the existing user-facing app.

This release only adds an **optional revision diagnostic** to:

- `Code.gs`: `GET /exec?view=revision`
- Vercel and Express: `GET /api/worksheets?view=revision`

The old `GET /api/worksheets`, contextual requests, and `view=metadata` are unchanged.

## Revision protocol

```json
{
  "success": true,
  "source": "gas",
  "revision": {
    "kind": "neo-ilma-revision-v1",
    "ready": false,
    "revision": null,
    "updatedAt": null,
    "reason": "tracker_missing"
  }
}
```

Reasons for `ready: false`:

- `tracker_missing`: the shared revision tab does not exist.
- `coverage_incomplete`: not every MASTER mutation has a reliable writer hook.
- `invalid_marker`: malformed revision identifier or timestamp.
- `upstream_unsupported`: old Apps Script deployment returns an array instead of a revision object.

Only a valid marker with `Complete_Coverage = TRUE` can return `ready: true`. **Do not interpret `ready: false` as “no change”.**

If upstream network fails, API returns `success: false, revision.ready: false`. The user-facing V3.6.3 cache remains responsible for offline fallback.

### Shared revision tab

This feature uses a shared **spreadsheet tab**, not `PropertiesService.getScriptProperties()`. Script Properties belong to a script project and are not automatically shared by the different Submission Portal, scanner, and read-only API scripts.

Optional tab name: `NEO_ILMA_REVISION`.

| Cell | Meaning | Example |
|---|---|---|
| A1 | `Revision` | column header |
| B1 | `Updated_At` | column header |
| C1 | `Complete_Coverage` | column header |
| A2 | opaque version string | `r20261129_085301_483729` |
| B2 | last *MASTER mutation* time (UTC ISO) | `2026-11-29T01:53:01.000Z` |
| C2 | coverage assurance | `FALSE` until all writers integrated |

From the **reader-side** Apps Script editor, an administrator may manually run `setupNeoIlmaRevisionTracker()` to create this tab with C2 = `FALSE`. Running setup twice preserves existing data. **Do not set C2 to TRUE yet.**

`doGet?view=revision` only reads A2:C2. It does not call `getWorksheets()` and does not read all MASTER rows.

## Critical limitation — where should the marker be updated?

The source ZIP contains the **read-only NEO ILMA API**, not the complete live Submission Portal approval / legacy-import script. A read endpoint cannot know a resource was just approved unless every MASTER writer publishes a marker **after its successful commit**.

These pathways require integration before C2 can become TRUE:

1. Submission Portal: approve-one and approve-all.
2. Direct uploads that write MASTER (if any); staged PENDING uploads must **not** bump the marker.
3. Legacy scanner imports and any backfill jobs.
4. Manual edits/deletes on MASTER. A spreadsheet installable `onEdit` trigger covers interactive edits, **not** programmatic changes made by other scripts.
5. Any other third-party app/script changing MASTER.

Use `docs/V3_7_1_WRITER_HOOK_EXAMPLE.txt` for a suggested hook. It is deliberately **not** installed into the read-only script or attached to a live write flow. Do not mark coverage complete until integration, audit, and tests confirm all paths.

### Recommended rollout sequence

**Step A (this release):** Deploy new Vercel/Express API. Existing UI remains unchanged. Without deploying the new GAS reader, `view=revision` will return `ready: false` and may still download the full old GAS dataset — so **do not poll this endpoint** during migration.

**Step B (optional):** Deploy the updated `Code.gs` to the live read-only Apps Script Web App, with a **new deployment version**. Test `.../exec?view=revision`, which should return `tracker_missing` or `coverage_incomplete` and never a resource array.

**Step C (later):** Instrument ALL actual writer scripts, including manual spreadsheet editing if used. Test every mutation path. Keep C2 FALSE until comprehensive coverage is verified.

**Step D (later):** Once fully reliable, set C2 TRUE. Only then consider a V3.7.x browser feature which compares server revision to locally cached revision before fetching resources. Preserve the V3.6.3 hourly fallback unless the revision signal is independently proven complete.

## Manual QA checklist

- `npm test`, `npm run build`, AI Studio simulation.
- Legacy `/api/worksheets` returns data as before.
- `?view=metadata` still reports global statistics.
- `?view=revision` before upgrading GAS returns `ready:false`, not a new resource array on the frontend.
- After upgrading GAS, `?view=revision` returns tracker status and never fetches MASTER.
- `?view=revision&class=2%20Inter` returns HTTP 400.
- Resource cards, Subject Home, historical journey, and Free Search still work.
- No extra automatic requests for `view=revision` appear in browser Network.
- Hourly refresh and manual refresh behave as V3.6.3 did.

## No guarantee until writers are integrated

This is a **safe diagnostic contract**, not a complete change-detection system yet. It intentionally does **not** promise fresh results from an unwired marker. The public user-facing refresh policy is unchanged.
