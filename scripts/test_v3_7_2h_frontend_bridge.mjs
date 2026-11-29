/** Zero-network tests for the isolated V3.7.2h frontend bridge. */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const ts = require("typescript");
let count = 0;
function check(condition, name) {
  assert.ok(condition, name);
  count++;
  console.log("PASS", name);
}
function read(rel) { return fs.readFileSync(path.join(root, rel), "utf8"); }
function transpileUtils(rel) {
  const code = ts.transpileModule(read(rel), { fileName: rel, reportDiagnostics: true, compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
  assert.equal(code.diagnostics.filter(d => d.category === ts.DiagnosticCategory.Error).length, 0);
  const mod = { exports: {} };
  new Function("module", "exports", code.outputText)(mod, mod.exports);
  return mod.exports;
}
const utils = transpileUtils("src/utils/submissionBridge.ts");
check(utils.isValidSubmissionPin("123456", "123456"), "local PIN equality accepts matching six-digit PIN");
check(!utils.isValidSubmissionPin("123457", "123456"), "incorrect PIN is rejected");
check(!utils.isValidSubmissionPin("", ""), "unset PIN never authorizes access");
check(!utils.isValidSubmissionPin("ABCDEF", "ABCDEF"), "non-numeric PIN does not authorize access");
check(!utils.isValidSubmissionPin("12345", "12345"), "short PIN does not authorize access");
check(utils.isTrustedSubmissionPortalUrl("https://script.google.com/macros/s/Abc_D-123/exec"), "proper GAS Web App URL accepted");
for (const unsafe of [
  "http://script.google.com/macros/s/Abc/exec",
  "https://script.google.com.evil.net/macros/s/Abc/exec",
  "https://evil.net/macros/s/Abc/exec",
  "https://script.google.com/macros/s/Abc/dev",
  "https://script.google.com/macros/s/Abc/exec?redirect=https://evil.net",
  "javascript:alert(1)",
  "",
]) check(!utils.isTrustedSubmissionPortalUrl(unsafe), `unsafe portal URL rejected: ${unsafe}`);
const dialog = read("src/components/SubmissionPinDialog.tsx");
const config = read("src/config/submissionBridge.ts");
const app = read("src/App.tsx");
const classDialog = read("src/components/ClassSelectionDialog.tsx");
const shortcut = read("src/components/TeacherSubmissionShortcut.tsx");
check(/SUBMISSION_ACCESS_PIN/.test(config) && /SUBMISSION_PORTAL_URL/.test(config), "PIN and destination are separate frontend config");
check(dialog.includes("isValidSubmissionPin") && dialog.includes("isTrustedSubmissionPortalUrl"), "dialog validates PIN and GAS URL locally");
const dialogWithoutComments = dialog.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
check(!/\bfetch\s*\(|google\.script\.run|axios|\/api\/submission-access/.test(dialogWithoutComments), "PIN dialog never calls a backend");
check(!/localStorage|sessionStorage|document\.cookie/.test(dialog), "PIN never stored in browser persistence");
check(dialog.includes('target="_blank"') && dialog.includes('rel="noopener noreferrer"'), "portal opens safely in a new tab");
check(dialog.includes("{linkUnlocked ?") && dialog.includes("href={SUBMISSION_PORTAL_URL}"), "portal link only appears after valid PIN in render branch");
check(app.includes("<TeacherSubmissionShortcut") && app.includes("<SubmissionPinDialog"), "main dashboard mounts teacher entry and PIN dialog");
check(app.includes("requiresClassSelection && !submissionGateOpen"), "first-visit class picker never blocks the PIN gate");
check(classDialog.includes("onOpenSubmission") && classDialog.includes("Portal Guru · PIN"), "first-visit gateway remains available without saving a class");
check(shortcut.includes("onOpen={") === false && shortcut.includes("onClick={onOpen}"), "staff shortcut opens only the local PIN dialog");
check(!fs.existsSync(path.join(root, "api/submission-access.ts")), "no submission backend endpoint added");
check(!fs.existsSync(path.join(root, "src/utils/submissionPortal.server.ts")), "no submission backend helper added");
check(!/submission-access|SUBMISSION_ACCESS_PIN|SUBMISSION_PORTAL_URL/.test(read("api/worksheets.ts")), "Resource API completely independent of Submission");
check(!/submission-access|SUBMISSION_ACCESS_PIN|SUBMISSION_PORTAL_URL/.test(read("server.ts")), "Express server completely independent of Submission");
check(!/submission-access|SUBMISSION_ACCESS_PIN|SUBMISSION_PORTAL_URL/.test(read("src/utils/smartCache.ts")), "Smart Cache completely independent of Submission");
console.log(`V3.7.2h frontend bridge: ${count}/${count} PASS`);
