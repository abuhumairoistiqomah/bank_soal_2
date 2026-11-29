/**
 * NEO ILMA V3.6.1 — test the actual Vercel API handler without network access.
 * Run with: npx tsx scripts/test_v3_6_1_api_handler.ts
 */
import assert from "node:assert/strict";
import type { IncomingMessage, ServerResponse } from "node:http";
import handler from "../api/worksheets";

const sample = [
  { id: "Q-001", grade: "5 Inter - 5 MQ", academicYear: "2026-2027", semester: "1", subject: "MATH", link: "https://example.com/a" },
  { id: "Q-002", grade: "5 Inter", academicYear: "2026-2027", semester: "", subject: "MATH", link: "https://example.com/b" },
  { id: "Q-003", grade: "5 Inter", academicYear: "2026-2027", semester: "2", subject: "MATH", link: "https://example.com/c" },
  { id: "Q-004", grade: "5 Inter", academicYear: "2025-2026", semester: "1", subject: "MATH", link: "https://example.com/d" },
];

const originalFetch = globalThis.fetch;
let passed = 0;

async function api(url: string, method = "GET") {
  let body: Record<string, any> | null = null;
  const headers: Record<string, string> = {};
  const res = {
    statusCode: 200,
    setHeader(key: string, value: string) { headers[key] = value; },
    end(value: string) { body = JSON.parse(value); },
  } as unknown as ServerResponse;
  await handler({ method, url } as IncomingMessage, res);
  return { status: res.statusCode, body: body!, headers };
}

function check(value: boolean, message: string) {
  assert.ok(value, message);
  console.log(`PASS ${message}`);
  passed++;
}

async function main() {
  globalThis.fetch = async () => new Response(JSON.stringify(sample), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

  try {
    const legacy = await api("/api/worksheets");
    check(legacy.status === 200 && legacy.body.success === true &&
      legacy.body.data.length === 4 && !("context" in legacy.body),
      "unfiltered legacy API still returns every resource with its old response shape");

    const scoped = await api("/api/worksheets?class=5%20Inter&year=2026-2027&semester=1");
    check(scoped.status === 200 && scoped.body.data.map((x: any) => x.id).join() === "Q-001,Q-002" &&
      scoped.body.context?.matchedCount === 2 && scoped.body.context?.sourceCount === 4,
      "contextual API scopes by class+year+semester and includes blank semester");

    const shared = await api("/api/worksheets?class=5%20MQ&semester=1");
    check(shared.body.data.map((x: any) => x.id).join() === "Q-001",
      "shared-grade record is available through the other target class");

    const invalid = await api("/api/worksheets?semester=3");
    check(invalid.status === 400 && invalid.body.success === false,
      "invalid period is rejected with HTTP 400");

    const wrongMethod = await api("/api/worksheets", "POST");
    check(wrongMethod.status === 405, "non-GET requests remain rejected");

    console.log(`V3.6.1 API handler: ${passed}/${passed} PASS`);
  } finally {
    globalThis.fetch = originalFetch;
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
