import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

// Match earlier regression scripts; work on AI Studio Node runtimes without
// requiring experimental TypeScript loading flags.
const nodeRequire = createRequire(import.meta.url);
const ts = nodeRequire("typescript");
function loadTs(relative) {
  const filename = resolve(dirname(fileURLToPath(import.meta.url)), "..", relative);
  const result = ts.transpileModule(readFileSync(filename, "utf8"), {
    fileName: filename,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    reportDiagnostics: true,
  });
  assert.equal((result.diagnostics || []).filter(d => d.category === ts.DiagnosticCategory.Error).length, 0);
  const m = { exports: {} };
  new Function("require", "module", "exports", result.outputText)(nodeRequire, m, m.exports);
  return m.exports;
}
const { describeApiHttpError } = loadTs("src/utils/apiDiagnostics.ts");
const { default: healthHandler } = loadTs("api/health.ts");

const test = async (name, fn) => { await fn(); console.log(`PASS ${name}`); };
const response = (body, status, contentType = "text/plain") =>
  new Response(body, { status, headers: { "content-type": contentType } });

await test("JSON error detail surfaces with status", async () => {
  const e = await describeApiHttpError(response(JSON.stringify({ error: "GAS error" }), 500, "application/json"), "Resource API");
  assert.match(e.message, /Resource API HTTP 500 — GAS error/);
});
await test("HTML 500 is replaced with actionable safe message", async () => {
  const e = await describeApiHttpError(response("<html><script>secrets</script></html>", 500), "Resource API");
  assert.match(e.message, /api\/health/);
  assert.doesNotMatch(e.message, /secrets/);
});
await test("Empty 500 response is diagnosed", async () => {
  const e = await describeApiHttpError(response("", 500), "Resource API");
  assert.match(e.message, /timeout/);
});
await test("404 reports API not deployed", async () => {
  const e = await describeApiHttpError(response("", 404), "Resource API");
  assert.match(e.message, /Endpoint tidak ditemukan/);
});
await test("403 reports access denied", async () => {
  const e = await describeApiHttpError(response("", 403), "Metadata API");
  assert.match(e.message, /Akses API ditolak/);
});
await test("server response text is limited and control chars removed", async () => {
  const e = await describeApiHttpError(response(JSON.stringify({ error: "X".repeat(1000) + "\n" }), 500, "application/json"), "Resource API");
  assert.ok(e.message.length < 225);
  assert.doesNotMatch(e.message, /\n/);
});
await test("JSON without error field gives fallback", async () => {
  const e = await describeApiHttpError(response('{"success":false}', 502, "application/json"), "Resource API");
  assert.match(e.message, /Server API bermasalah/);
});
await test("independent Vercel health returns JSON HTTP 200", async () => {
  let output = "";
  const headers = {};
  const res = {
    statusCode: 0,
    setHeader(k, v) { headers[k] = v; },
    end(value) { output = value; },
  };
  healthHandler({ method: "GET" }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(JSON.parse(output).status, "ok");
  assert.equal(headers["Cache-Control"], "no-store");
});
await test("health route rejects POST without exposing data", async () => {
  let output = "";
  const res = { statusCode: 0, setHeader() {}, end(value) { output = value; } };
  healthHandler({ method: "POST" }, res);
  assert.equal(res.statusCode, 405);
  assert.equal(JSON.parse(output).success, false);
});
const root = resolve(import.meta.dirname, "..");
const app = readFileSync(resolve(root, "src/App.tsx"), "utf8");
const server = readFileSync(resolve(root, "server.ts"), "utf8");
const api = readFileSync(resolve(root, "api/worksheets.ts"), "utf8");
const originalApi = readFileSync(resolve(root, "scripts/test_v3_7_1_revision.ts"), "utf8");
await test("all frontend paths use shared diagnostic helper", async () => {
  assert.match(app, /describeApiHttpError\(response, "Resource API"\)/);
  assert.match(app, /describeApiHttpError\(response, "Metadata API"\)/);
});
await test("teacher PIN route is lazily loaded; no top-level coupling to resource server", async () => {
  assert.doesNotMatch(server, /^import .*submissionPortal\.server/m);
  assert.match(server, /await import\("\.\/src\/utils\/submissionPortal\.server\.js"\)/);
});
await test("original resource endpoint and revision metadata preserved", async () => {
  assert.match(api, /parseContextualFilters/);
  assert.match(api, /buildResourceMetadata/);
  assert.match(api, /filterResourcesByContext/);
  assert.match(originalApi, /revision/);
});
console.log("12/12 diagnostics and compatibility checks passed");
