import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const ts = require("typescript");
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const source = fs.readFileSync(path.join(root, "src/utils/submissionAccessResponse.ts"), "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
});
const module = { exports: {} };
new Function("require", "module", "exports", compiled.outputText)(require, module, module.exports);
const { readSubmissionAccessResponse } = module.exports;

let passed = 0;
async function check(title, handler) {
  await handler();
  passed++;
  console.log(`PASS ${title}`);
}
function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json" },
  });
}
const url = "https://script.google.com/macros/s/GOOD_ID/exec";

await check("Valid six-digit PIN response returns the portal URL", async () => {
  assert.deepEqual(await readSubmissionAccessResponse(json({ success: true, url })), { url });
});
await check("Incorrect PIN displays an Indonesian explanation", async () => {
  await assert.rejects(readSubmissionAccessResponse(json({ success: false, error: { message: "no" } }, 401)), /PIN akses tidak sesuai/);
});
await check("Structured 500 errors show an actual string, not [object Object]", async () => {
  await assert.rejects(readSubmissionAccessResponse(json({ success: false, error: { message: "Backend failed to start" } }, 500)), e => {
    assert.match(e.message, /HTTP 500/);
    assert.match(e.message, /Backend failed to start/);
    assert.doesNotMatch(e.message, /\[object Object\]/);
    return true;
  });
});
await check("Deeply nested errors are handled", async () => {
  await assert.rejects(readSubmissionAccessResponse(json({ error: { error: { detail: "Runtime not started" } } }, 502)), /Runtime not started/);
});
await check("Unrecognized object cannot leak [object Object]", async () => {
  await assert.rejects(readSubmissionAccessResponse(json({ error: { trace: { info: 22 } } }, 500)), e => {
    assert.match(e.message, /HTTP 500/);
    assert.doesNotMatch(e.message, /\[object Object\]/);
    return true;
  });
});
await check("HTML 404 indicates missing backend route", async () => {
  await assert.rejects(readSubmissionAccessResponse(new Response("<!doctype html><html></html>", {status:404})), /Endpoint verifikasi PIN tidak tersedia/);
});
await check("HTML 200 indicates preview fallback instead of API", async () => {
  await assert.rejects(readSubmissionAccessResponse(new Response("<html>Vite app</html>", {status:200})), /bukan JSON verifikasi PIN/);
});
await check("Rate limiting errors remain understandable", async () => {
  await assert.rejects(readSubmissionAccessResponse(json({error: "Too many requests"}, 429)), /Terlalu banyak percobaan/);
});
await check("Unknown successful payload is rejected", async () => {
  await assert.rejects(readSubmissionAccessResponse(json({ok: true, data:{}})), /Format respons server/);
});
await check("Error strings do not bypass success flag", async () => {
  await assert.rejects(readSubmissionAccessResponse(json({ success:false,error:"Akses ditolak" })), /Akses ditolak/);
});
await check("Long opaque errors are bounded", async () => {
  await assert.rejects(readSubmissionAccessResponse(json({error:{message:"x".repeat(2000)}}, 503)), e => {
    assert.ok(e.message.length < 400);
    return true;
  });
});
await check("PIN dialog uses the robust response parser again", async () => {
  const component = fs.readFileSync(path.join(root,"src/components/SubmissionPortalDialog.tsx"),"utf8");
  assert.match(component,/readSubmissionAccessResponse/);
  assert.match(component,/api\/submission-access/);
  assert.match(component,/type="password"/);
  assert.doesNotMatch(component,/getTeacherPortalUrl/);
});
await check("Legacy backend still exists and resource API keeps its contract", async () => {
  assert.ok(fs.existsSync(path.join(root,"api/worksheets.ts")));
  assert.ok(fs.existsSync(path.join(root,"api/submission-access.ts")));
});
console.log(`\nV3.7.2e response handling: ${passed}/${passed} PASS`);
