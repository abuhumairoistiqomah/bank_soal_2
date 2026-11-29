/**
 * V3.7.2b submission entry verification using local TypeScript transpilation.
 * Runs without a browser, Google account, or a live Apps Script deployment.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const nodeRequire = createRequire(import.meta.url);
const ts = nodeRequire("typescript");
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

let passed = 0;
function test(name, fn) {
  return Promise.resolve().then(fn).then(() => {
    passed++;
    console.log("PASS", name);
  });
}

function moduleFromFile(rel, substitutions = {}) {
  const absolute = path.join(root, rel);
  const source = fs.readFileSync(absolute, "utf8");
  const output = ts.transpileModule(source, {
    fileName: absolute,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    reportDiagnostics: true,
  });
  const diagnostics = output.diagnostics?.filter(d => d.category === ts.DiagnosticCategory.Error) || [];
  assert.equal(diagnostics.length, 0, rel + " transpilation must have no errors");
  const m = { exports: {} };
  const customRequire = (name) => substitutions[name] ?? nodeRequire(name);
  new Function("require", "module", "exports", output.outputText)(customRequire, m, m.exports);
  return m.exports;
}

const pure = moduleFromFile("src/utils/submissionPortal.server.ts");

async function runEndpoint(method, body) {
  const api = moduleFromFile("api/submission-access.ts", {
    "../src/utils/submissionPortal.server.js": pure,
  });
  const headers = {};
  let statusCode = 200;
  let output = "";
  const res = {
    setHeader(key, value) { headers[key.toLowerCase()] = value; },
    end(data) { output = String(data); },
    get statusCode() { return statusCode; },
    set statusCode(value) { statusCode = value; },
  };
  await api.default({ method, body }, res);
  return { statusCode, headers, data: JSON.parse(output) };
}

const TEST_PIN = "654321";
const previousPin = process.env.SUBMISSION_ACCESS_PIN;
const previousUrl = process.env.SUBMISSION_PORTAL_URL;
process.env.SUBMISSION_ACCESS_PIN = TEST_PIN;
process.env.SUBMISSION_PORTAL_URL = "https://script.google.com/macros/s/TEST_SCRIPT_ID/exec";

try {
  await test("No PIN / invalid six digits rejected", () => {
    assert.equal(pure.verifySubmissionPin("", TEST_PIN), false);
    assert.equal(pure.verifySubmissionPin("123", TEST_PIN), false);
    assert.equal(pure.verifySubmissionPin("abc123", TEST_PIN), false);
    assert.equal(pure.verifySubmissionPin(654321, TEST_PIN), false);
  });
  await test("PIN exact-match only", () => {
    assert.equal(pure.verifySubmissionPin(TEST_PIN, TEST_PIN), true);
    assert.equal(pure.verifySubmissionPin("654320", TEST_PIN), false);
    assert.equal(pure.verifySubmissionPin("654322", TEST_PIN), false);
  });
  await test("Portal URL restricted to deployed Apps Script", () => {
    assert.ok(pure.getSubmissionPortalUrl().startsWith("https://script.google.com/macros/s/"));
    for (const url of [
      "http://script.google.com/macros/s/ID/exec",
      "https://evil.example.com/macros/s/ID/exec",
      "https://script.google.com/macros/s/ID/dev",
      "https://script.google.com.evil.com/macros/s/ID/exec",
    ]) assert.throws(() => pure.getSubmissionPortalUrl(url));
  });
  await test("GET cannot submit PIN", async () => {
    const result = await runEndpoint("GET", { pin: TEST_PIN });
    assert.equal(result.statusCode, 405);
    assert.equal(result.data.success, false);
  });
  await test("Incorrect PIN receives HTTP 401", async () => {
    const result = await runEndpoint("POST", { pin: "654320" });
    assert.equal(result.statusCode, 401);
    assert.equal(result.data.success, false);
  });
  await test("Correct PIN returns trusted portal URL", async () => {
    const result = await runEndpoint("POST", { pin: TEST_PIN });
    assert.equal(result.statusCode, 200);
    assert.equal(result.data.success, true);
    assert.ok(result.data.url.startsWith("https://script.google.com/macros/s/"));
    assert.equal(result.headers["cache-control"], "no-store");
  });
  await test("Malformed POST body receives HTTP 400", async () => {
    const result = await runEndpoint("POST", "{garbage}");
    assert.equal(result.statusCode, 400);
  });
  await test("POST JSON string works on Vercel", async () => {
    const result = await runEndpoint("POST", JSON.stringify({ pin: TEST_PIN }));
    assert.equal(result.statusCode, 200);
  });
  await test("Unsafe portal env URL cannot be returned", async () => {
    process.env.SUBMISSION_PORTAL_URL = "https://evil.example.com/phishing";
    const result = await runEndpoint("POST", { pin: TEST_PIN });
    assert.equal(result.statusCode, 500);
    process.env.SUBMISSION_PORTAL_URL = "https://script.google.com/macros/s/TEST_SCRIPT_ID/exec";
  });
  await test("CTA stays after parent material/stats", () => {
    const src = fs.readFileSync(path.join(root,"src/App.tsx"),"utf8");
    assert.ok(src.indexOf("<TeacherSubmissionShortcut") > src.indexOf("<DashboardStats"));
    assert.ok(src.includes("<SubmissionPortalDialog"));
    assert.ok(src.includes("onOpenSubmission={() => setSubmissionGateOpen(true)}"));
  });
  await test("Direct /submission opens teacher PIN dialog", () => {
    const src = fs.readFileSync(path.join(root,"src/App.tsx"),"utf8");
    assert.ok(src.includes("submissionGateOpen"));
    assert.ok(src.includes("window.location.pathname"));
    assert.ok(src.includes("submission\\/?$"));
  });
  await test("Browser source does not contain access PIN", () => {
    for (const rel of ["src/App.tsx", "src/components/SubmissionPortalDialog.tsx", "src/components/TeacherSubmissionShortcut.tsx", "src/components/ClassSelectionDialog.tsx"]) {
      const src = fs.readFileSync(path.join(root, rel),"utf8");
      assert.equal(src.includes("787898"), false, rel + " must not include private PIN");
    }
  });
  await test("Express route uses same server-side check", () => {
    const server = fs.readFileSync(path.join(root,"server.ts"),"utf8");
    assert.ok(server.includes('app.post("/api/submission-access"'));
    assert.ok(server.includes("verifySubmissionPin(req.body?.pin)"));
  });
  await test("PIN dialog reveals trusted link only after server verification", () => {
    const src = fs.readFileSync(path.join(root, "src/components/SubmissionPortalDialog.tsx"),"utf8");
    assert.ok(src.includes('target="_blank"'));
    assert.ok(src.includes('rel="noopener noreferrer"'));
    assert.ok(src.includes("readSubmissionAccessResponse"));
    assert.ok(src.includes("href={verifiedUrl}"));
    assert.ok(src.includes("/api/submission-access"));
    assert.ok(src.includes('type="password"'));
  });
  await test("No changes to revision, cache, and refresh logic", () => {
    const src = fs.readFileSync(path.join(root,"src/App.tsx"),"utf8");
    assert.ok(src.includes("hasCrossedHourBoundary"));
    assert.ok(src.includes("readSmartCache"));
    assert.ok(src.includes("resourceRequestDeduper"));
  });
} finally {
  if (previousPin === undefined) delete process.env.SUBMISSION_ACCESS_PIN;
  else process.env.SUBMISSION_ACCESS_PIN = previousPin;
  if (previousUrl === undefined) delete process.env.SUBMISSION_PORTAL_URL;
  else process.env.SUBMISSION_PORTAL_URL = previousUrl;
}
console.log("\nV3.7.2b submission entry:", passed, "PASS / 0 FAIL");
