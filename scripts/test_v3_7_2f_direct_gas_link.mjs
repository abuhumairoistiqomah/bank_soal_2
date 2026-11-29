import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url);
const ts = require("typescript");
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let passed = 0;
function check(name, cb) { cb(); passed++; console.log("PASS", name); }
const load = file => fs.readFileSync(path.join(root,file),"utf8");
const util = load("src/utils/teacherPortalLink.ts");
const transpiled = ts.transpileModule(util,{ compilerOptions:{module:ts.ModuleKind.CommonJS, target:ts.ScriptTarget.ES2022},reportDiagnostics:true });
assert.equal((transpiled.diagnostics || []).length,0);
const m={exports:{}};
new Function("require","module","exports",transpiled.outputText)(require,m,m.exports);
const {getTeacherPortalUrl} = m.exports;
check("GAS URL is valid or deliberately unconfigured in shareable",()=>{
  const current = getTeacherPortalUrl();
  assert.ok(current === null || current.startsWith("https://script.google.com/macros/s/"));
});
check("Blocks non-GAS and non-HTTPS redirects",()=>{
  for(const value of ["https://example.com/exec","http://script.google.com/macros/s/id/exec","https://script.google.com/macros/s/id/dev","javascript:alert(1)"])
    assert.equal(getTeacherPortalUrl(value),null);
});
check("Accepts a deployed GAS Web App /exec URL",()=>{
  assert.equal(getTeacherPortalUrl("https://script.google.com/macros/s/TEST/exec"),"https://script.google.com/macros/s/TEST/exec");
});
check("Dialog never posts PIN to local backend",()=>{
  const c=load("src/components/SubmissionPortalDialog.tsx");
  assert.match(c,/target="_blank"/);
  assert.match(c,/rel="noopener noreferrer"/);
  assert.doesNotMatch(c,/api\/submission-access/);
  assert.doesNotMatch(c, /type="password"/);
  assert.match(c,/Masukkan PIN sekolah pada halaman Submission Portal/);
});
check("Parent screen still has shortcut and typed /submission link modal",()=>{
  const a=load("src/App.tsx");
  assert.match(a,/<TeacherSubmissionShortcut/);
  assert.match(a,/<SubmissionPortalDialog/);
  assert.ok(a.includes("submission\\/?$"));
});
check("Vercel resource API avoids 2x15-second upstream attempts",()=>{
  const a=load("api/worksheets.ts");
  assert.match(a,/const attempts = 1/);
  assert.match(a,/fetchWithTimeout\(gasUrl, 8_000\)/);
  assert.match(a,/source: "upstream-error"/);
});
check("Cache and hourly refresh untouched",()=>{
  const a=load("src/App.tsx");
  assert.match(a,/hasCrossedHourBoundary/);
  assert.match(a,/readSmartCache/);
  assert.match(a,/resourceRequestDeduper/);
});
check("Teacher PIN is never embedded in browser components",()=>{
  for(const f of ["src/App.tsx","src/components/SubmissionPortalDialog.tsx","src/components/TeacherSubmissionShortcut.tsx","src/utils/teacherPortalLink.ts"])
    assert.doesNotMatch(load(f),/787898/);
});
check("Both runtime health endpoints identify version 3.7.2f",()=>{
  assert.match(load("api/health.ts"),/version: "3.7.2f"/);
  assert.match(load("server.ts"),/version: "3.7.2f"/);
});
console.log(`\nV3.7.2f: ${passed}/${passed} PASS`);
