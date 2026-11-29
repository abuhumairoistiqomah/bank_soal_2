/** V3.7.2j — exam context is independent of action/study intent. */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
let ts;
try { ts = require("typescript"); }
catch {
  const bin = fs.realpathSync(execFileSync("which", ["tsc"], { encoding: "utf8" }).trim());
  ts = require(path.join(path.dirname(bin), "..", "lib", "typescript.js"));
}
const loadModule = relative => {
  const filename = path.join(root, relative);
  const result = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    fileName: filename,
    reportDiagnostics: true,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  assert.equal((result.diagnostics ?? []).filter(d => d.category === ts.DiagnosticCategory.Error).length, 0, `transpile ${relative}`);
  const mod = { exports: {} };
  new Function("module", "exports", result.outputText)(mod, mod.exports);
  return mod.exports;
};
const { isExamPreparationResource } = loadModule("src/utils/examPreparation.ts");
const { classifyResourcePurpose } = loadModule("src/utils/resourcePurpose.ts");
let passed = 0;
const expectExam = (description, meta, expected) => {
  assert.equal(isExamPreparationResource(meta), expected, description);
  console.log("PASS", description);
  passed++;
};
for (const term of ["STS", "SAS", "SAT", "ASTS", "ASAS", "ASAT", "Try Out", "Try-out", "Tryout", "Test", "Tests", "Pretest", "Posttest", "Pre-test", "Post Test"]) {
  expectExam(`exact ${term}`, { taskName: term }, true);
  expectExam(`embedded title ${term}`, { taskName: `Latihan persiapan ${term} Matematika` }, true);
  expectExam(`mixed case ${term}`, { topic: `rEVieW ${term.toLowerCase()}` }, true);
}
for (const term of ["Try_Out", "Try.Out", "Try/Out", "Try---Out", "TryOuts", "Try Outs"]) {
  expectExam(`separator or plural ${term}`, { taskName: `Review ${term} IPA` }, true);
}
for (const meta of [
  { type: "Worksheet STS" },
  { type: "Test" },
  { topic: "Test Review" },
  { chapter: "Preparation for TEST" },
  { taskName: "Test 1" },
  { taskName: "Pretest English" },
  { taskName: "Post-test Mathematics" },
  { type: "Modul ASAT" },
  { topic: "Ujian SAS" },
  { chapter: "Persiapan ASTS Semester 1" },
  { chapter: "Persiapan Try-out" },
  { type: "PDF", taskName: "Modul", topic: "Bab Try Out" },
  { type: "PDF", taskName: "Materi", chapter: "ASAS" },
]) expectExam(`metadata ${JSON.stringify(meta)}`, meta, true);
for (const meta of [
  { taskName: "Saturday Morning Class" },
  { taskName: "Contest Winners" },
  { taskName: "Testing Laboratory Equipment" },
  { taskName: "Testimonial Video" },
  { taskName: "Attestation Form" },
  { taskName: "A Testimony of History" },
  { taskName: "Sasaran Pembelajaran" },
  { topic: "SASTRA Indonesia" },
  { type: "PPTX", taskName: "Presentation about digestion" },
  { type: "Quiz", taskName: "Worksheet Daily Practice" },
  { taskName: "ASTS2" },
  { taskName: "ASSAT" },
  { taskName: "TRYOUTER" },
  { taskName: "HISTORY" },
  { type: "PDF", taskName: "Materials - Basic Division" },
  { type: "", taskName: "" },
  { type: undefined, topic: null, chapter: 20 },
]) expectExam(`must remain non-exam ${JSON.stringify(meta)}`, meta, false);

for (const [name, meta, purpose] of [
  ["Worksheet SAS", { type: "Worksheet", taskName: "Persiapan SAS" }, "action"],
  ["Test paper", { type: "PDF", taskName: "Test Preparation Questions" }, "action"],
  ["Module Test", { type: "Learning Material", taskName: "Test Review Module" }, "study"],
  ["Quiz ASAS", { type: "Quizizz", taskName: "Tryout ASAS" }, "action"],
  ["PPT ASTS", { type: "PPT", taskName: "Slide review ASTS" }, "study"],
  ["Modul ASAT", { type: "Learning Material", taskName: "Modul ASAT" }, "study"],
  ["Unspecified PDF STS", { type: "PDF", taskName: "STS" }, "unspecified"],
]) {
  assert.equal(isExamPreparationResource(meta), true, name);
  assert.equal(classifyResourcePurpose(meta), purpose, `preserve purpose ${name}`);
  passed++;
  console.log("PASS purpose independent", name);
}
const cardPath = path.join(root, "src/components/ResourceCard.tsx");
const card = fs.readFileSync(cardPath, "utf8");
for (const snippet of [
  'isExamPreparationResource', 'examCardStyle', 'bg-[#F1ECFF]', 'border-violet-300',
  'Persiapan Ujian', 'examSecondaryBadge', 'Untuk Dikerjakan', 'Untuk Dipelajari',
  'cardPurposeStyle[resourcePurpose]', 'resourcePurpose === "action" ? "Kerjakan"',
  'resourcePurpose === "study" ? "Pelajari"', 'styles.button',
  'renderFormatBadge(worksheet.type)', 'target="_blank"',
]) {
  assert.ok(card.includes(snippet), `card component invariant ${snippet}`);
  console.log("PASS UI", snippet);
  passed++;
}
for (const view of ["WorksheetList.tsx", "HistoricalExplorer.tsx", "FreeSearchExplorer.tsx"]) {
  assert.ok(fs.readFileSync(path.join(root, "src/components", view), "utf8").includes("<ResourceCard"));
  console.log("PASS shared component", view);
  passed++;
}
for (const filename of ["src/components/ResourceCard.tsx", "src/utils/examPreparation.ts"]) {
  const code = fs.readFileSync(path.join(root, filename), "utf8");
  const parsed = ts.createSourceFile(filename, code, ts.ScriptTarget.ES2022, true, filename.endsWith("tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  assert.equal(parsed.parseDiagnostics.length, 0, `TypeScript parse ${filename}`);
  console.log("PASS TypeScript parse", filename);
  passed++;
}
console.log(`\nV3.7.2k exam preparation cards: ${passed}/${passed} PASS`);
