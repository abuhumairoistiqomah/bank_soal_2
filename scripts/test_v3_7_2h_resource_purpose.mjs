/** V3.7.2h: resource intent classifier and UI invariants (node-only). */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const ts = require(process.env.NODE_TYPESCRIPT_PATH || "typescript");
const filename = path.join(root, "src/utils/resourcePurpose.ts");
const compiled = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
  fileName: filename,
  reportDiagnostics: true,
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
});
assert.equal((compiled.diagnostics ?? []).filter(x => x.category === ts.DiagnosticCategory.Error).length, 0);
const mod = { exports: {} };
new Function("module", "exports", compiled.outputText)(mod, mod.exports);
const { classifyResourcePurpose: classify } = mod.exports;
let passed = 0;
function check(name, input, expected) {
  assert.equal(classify(input), expected, name);
  console.log("PASS", name);
  passed++;
}

check("Worksheet", { type: "Worksheet" }, "action");
check("Worksheet PDF", { type: "Worksheets PDF" }, "action");
check("Quizizz", { type: "Quizizz" }, "action");
check("Kuis", { type: "Kuis Online" }, "action");
check("Google Form quiz", { type: "Quiz Form" }, "action");
check("Latihan Soal", { type: "Latihan Soal" }, "action");
check("Assignments", { type: "Assignments" }, "action");
check("LKPD", { type: "LKPD" }, "action");
check("Practice test", { type: "Practice Test" }, "action");
check("Learning Material", { type: "Learning Material" }, "study");
check("Bahan Ajar", { type: "Bahan Ajar" }, "study");
check("Modul", { type: "Modul" }, "study");
check("PPTX", { type: "PPTX" }, "study");
check("PowerPoint", { type: "PowerPoint" }, "study");
check("Slides", { type: "Google Slides" }, "study");
check("Rangkuman", { type: "Rangkuman" }, "study");
check("Video belajar", { type: "Video Pembelajaran" }, "study");
check("PDF alone is ambiguous", { type: "PDF" }, "unspecified");
check("DOC alone is ambiguous", { type: "DOCX" }, "unspecified");
check("Link alone is ambiguous", { type: "Link" }, "unspecified");
check("Blank Type and blank title", { type: "" }, "unspecified");
check("PDF worksheet title", { type: "PDF", taskName: "Worksheet Chapter 2" }, "action");
check("PDF quiz topic", { type: "PDF", topic: "Quiz tentang pecahan" }, "action");
check("PDF module title", { type: "PDF", taskName: "Modul Bilangan" }, "study");
check("Unknown format with handout topic", { type: "DOCX", topic: "Handout fractions" }, "study");
check("Explicit Type wins over title", { type: "Worksheet PDF", taskName: "Materi Pecahan" }, "action");
check("Explicit learning Type wins over title", { type: "Learning Material", taskName: "Latihan tentang pecahan" }, "study");
check("No substring false positive: quizmaster", { type: "Quizmaster" }, "unspecified");
check("No substring false positive: testing", { type: "Testing" }, "unspecified");
check("Unknown type does not throw", { type: undefined, taskName: null, topic: 12 }, "unspecified");

const card = fs.readFileSync(path.join(root, "src/components/ResourceCard.tsx"), "utf8");
for (const snippet of [
  "classifyResourcePurpose", "bg-emerald-50", "bg-[#FFF7E8]",
  "Untuk Dikerjakan", "Untuk Dipelajari", "cardPurposeStyle[resourcePurpose]",
  "renderFormatBadge(worksheet.type)", "target=\"_blank\"",
]) {
  assert.ok(card.includes(snippet), `ResourceCard invariant: ${snippet}`);
  passed++;
  console.log("PASS UI", snippet);
}
for (const view of ["WorksheetList.tsx", "HistoricalExplorer.tsx", "FreeSearchExplorer.tsx"]) {
  assert.ok(fs.readFileSync(path.join(root, "src/components", view), "utf8").includes("<ResourceCard"));
  passed++;
  console.log("PASS shared view", view);
}
console.log(`\nV3.7.2h resource purpose: ${passed} PASS / 0 FAIL`);
