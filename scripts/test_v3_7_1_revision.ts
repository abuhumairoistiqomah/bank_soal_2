/**
 * V3.7.1: opt-in Data Revision Check acceptance tests.
 * Run: npx tsx scripts/test_v3_7_1_revision.ts
 * Offline: mocked upstream and spreadsheet, no real GAS calls.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import type { IncomingMessage, ServerResponse } from "node:http";
import apiHandler from "../api/worksheets";
import { gasRevisionUrl, parseDataRevisionStatus, REVISION_PROTOCOL } from "../src/utils/dataRevision";

let passed = 0;
function test(condition: unknown, label: string) {
  assert.ok(condition, label);
  passed++;
  console.log(`PASS ${label}`);
}

const NOW = "2026-11-29T01:00:00.000Z";
const REVISION = { kind: REVISION_PROTOCOL, ready: true, revision: "rev-20261129-001", updatedAt: NOW, reason: null };
const worksheets = [
  { id: "Q-001", grade: "5 Inter - 5 MQ", subject: "MATH", semester: "1", academicYear: "2026-2027", link: "https://example.com/a" },
  { id: "Q-002", grade: "5 Inter", subject: "SCIENCE", semester: "", academicYear: "2026-2027", link: "https://example.com/b" },
];

async function mockApi(url: string) {
  let body: any = null;
  const headers: Record<string, string> = {};
  const res = {
    statusCode: 200,
    setHeader(key: string, value: string) { headers[key.toLowerCase()] = value; },
    end(text: string) { body = JSON.parse(text); },
  } as unknown as ServerResponse;
  await apiHandler({ method: "GET", url } as IncomingMessage, res);
  return { status: res.statusCode, body, headers };
}

async function main() {
  test(parseDataRevisionStatus(null).ready === false, "missing revision never asserts freshness");
  test(parseDataRevisionStatus(worksheets).reason === "upstream_unsupported", "old GAS array does not fake a revision");
  test(parseDataRevisionStatus({ kind: REVISION_PROTOCOL, ready: false, reason: "coverage_incomplete", revision: "x" }).reason === "coverage_incomplete", "incomplete writer coverage is explicitly unavailable");
  test(parseDataRevisionStatus({ ...REVISION, revision: "invalid value spaces" }).reason === "invalid_marker", "invalid revision identifier is rejected");
  test(parseDataRevisionStatus({ ...REVISION, updatedAt: "not-a-date" }).reason === "invalid_marker", "invalid revision timestamp is rejected");
  test(parseDataRevisionStatus(REVISION).ready && parseDataRevisionStatus(REVISION).revision === REVISION.revision, "valid trusted revision is accepted");
  test(gasRevisionUrl("https://script.google.com/macros/s/abc/exec?foo=bar").includes("foo=bar&view=revision"), "upstream revision URL keeps pre-existing parameters");
  assert.throws(() => gasRevisionUrl("http://example.org/exec"), /HTTPS/);
  test(true, "non-HTTPS GAS URL is rejected by revision helper");

  const originalFetch = globalThis.fetch;
  let upstreamCalls = 0;
  let lastView = "";
  let nextRevision: unknown = REVISION;
  let failUpstream = false;
  globalThis.fetch = async (input: RequestInfo | URL) => {
    upstreamCalls++;
    const target = new URL(String(input));
    lastView = target.searchParams.get("view") ?? "";
    if (failUpstream) throw new Error("network offline");
    return new Response(JSON.stringify(lastView === "revision" ? nextRevision : worksheets), { status: 200 });
  };
  try {
    const old = await mockApi("/api/worksheets");
    test(old.status === 200 && old.body.data.length === 2 && !("revision" in old.body), "unfiltered resource response remains unchanged");
    const scoped = await mockApi("/api/worksheets?class=5%20MQ&semester=1");
    test(scoped.status === 200 && scoped.body.data.length === 1, "shared-grade filtering remains unchanged");
    const metadata = await mockApi("/api/worksheets?view=metadata");
    test(metadata.status === 200 && metadata.body.metadata.totalResources === 2, "metadata view remains unchanged");

    const revision = await mockApi("/api/worksheets?view=revision");
    test(revision.status === 200 && revision.body.success === true && revision.body.revision.ready === true && lastView === "revision", "revision view proxies lightweight GAS endpoint");
    test(revision.headers["cache-control"] === "no-store", "revision response disables intermediate caching");
    test(!("data" in revision.body) && !("metadata" in revision.body), "revision endpoint does not return resource links or metadata payload");
    const callsBeforeBad = upstreamCalls;
    const invalid = await mockApi("/api/worksheets?view=revision&class=5%20Inter");
    test(invalid.status === 400 && upstreamCalls === callsBeforeBad, "revision endpoint rejects contextual filters without fetching GAS");

    nextRevision = worksheets; // old GAS unchanged, returns full array
    const legacyGas = await mockApi("/api/worksheets?view=revision");
    test(legacyGas.body.revision.ready === false && legacyGas.body.revision.reason === "upstream_unsupported", "legacy GAS produces unsupported status, not stale=unchanged");
    nextRevision = { ...REVISION, ready: false, reason: "coverage_incomplete" };
    const incomplete = await mockApi("/api/worksheets?view=revision");
    test(incomplete.body.revision.ready === false && incomplete.body.revision.reason === "coverage_incomplete", "unwired upload paths cannot report a trusted revision");
    failUpstream = true;
    const offline = await mockApi("/api/worksheets?view=revision");
    test(offline.body.success === false && offline.body.revision.ready === false, "network failures never claim revision unchanged");
  } finally {
    globalThis.fetch = originalFetch;
  }

  // Test Code.gs independently, without using Google APIs.
  const source = fs.readFileSync("Code.gs", "utf8");
  let masterReads = 0;
  let mutationCalls = 0;
  let trackerRows: unknown[] | null = null;
  let trackerPresent = false;
  let lastRow = 2;
  const context: Record<string, unknown> = {
    Date,
    console,
    SpreadsheetApp: {
      getActiveSpreadsheet: () => ({
        getSheetByName: (name: string) => name === "NEO_ILMA_REVISION" && trackerPresent
          ? {
              getLastRow: () => lastRow,
              getRange: (row: number, column: number, countR: number, countC: number) => ({
                getValues: () => [trackerRows],
                setValues: (rows: unknown[][]) => { mutationCalls++; trackerRows = rows[0]; lastRow = 2; },
              }),
            }
          : name === "Sheet1"
            ? {
                getDataRange: () => ({ getValues: () => { masterReads++; return [
                  ["ID", "Grade", "Subject", "Link"],
                  ["Q-123", "5 Inter", "MATH", "https://example.com/m"],
                ]; } }),
              }
            : null,
        getSheets: () => [],
        insertSheet: () => { trackerPresent = true; return {
          getLastRow: () => lastRow,
          getRange: () => ({ setValues: (values: unknown[][]) => { mutationCalls++; trackerRows = values[0]; } }),
        }; },
      }),
    },
    ContentService: {
      MimeType: { JSON: "json" },
      createTextOutput: (value: string) => ({ setMimeType: () => ({ getContent: () => value }) }),
    },
  };
  vm.createContext(context);
  vm.runInContext(source, context);
  const doGet = context.doGet as (event: { parameter?: { view?: string } }) => { getContent(): string };
  const missing = JSON.parse(doGet({ parameter: { view: "revision" } }).getContent());
  test(missing.ready === false && missing.reason === "tracker_missing" && masterReads === 0, "GAS revision request never reads MASTER when tracker is missing");
  trackerPresent = true;
  trackerRows = ["rev-1", NOW, false];
  const incompleteGAS = JSON.parse(doGet({ parameter: { view: "revision" } }).getContent());
  test(incompleteGAS.ready === false && incompleteGAS.reason === "coverage_incomplete" && mutationCalls === 0, "GAS does not trust unwired tracker or write on GET");
  trackerRows = ["rev-2", NOW, true];
  const readyGAS = JSON.parse(doGet({ parameter: { view: "revision" } }).getContent());
  test(readyGAS.ready === true && readyGAS.revision === "rev-2" && masterReads === 0, "GAS reads three marker cells without scanning MASTER");
  const legacyGAS = JSON.parse(doGet({ parameter: {} }).getContent());
  test(Array.isArray(legacyGAS) && legacyGAS.length === 1 && masterReads === 1, "GAS legacy /exec still returns worksheet array");
  console.log(`V3.7.1 revision protocol: ${passed} PASS, 0 FAIL`);
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
