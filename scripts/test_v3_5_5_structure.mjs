import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
const shortcut = readFileSync(new URL("../src/components/FreeSearchShortcut.tsx", import.meta.url), "utf8");
const dialog = readFileSync(new URL("../src/components/ClassSelectionDialog.tsx", import.meta.url), "utf8");
const worksheet = readFileSync(new URL("../src/components/WorksheetList.tsx", import.meta.url), "utf8");
const subjectHome = readFileSync(new URL("../src/components/SubjectHome.tsx", import.meta.url), "utf8");
const freeLogic = readFileSync(new URL("../src/utils/freeSearch.ts", import.meta.url), "utf8");
const packageJson = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));

let passed = 0;
function check(condition, name) {
  assert.ok(condition, name);
  console.log(`PASS: ${name}`);
  passed += 1;
}

// Direct homepage access, no daily subject required.
const classesPosition = app.indexOf('<MyClassesPanel');
const homeShortcutPosition = subjectHome.indexOf('<FreeSearchShortcut placement="home" />');
const subjectListPosition = subjectHome.indexOf('list.map((item)');
const worksheetPosition = app.indexOf('<WorksheetList');
check(classesPosition >= 0 && worksheetPosition > classesPosition &&
      homeShortcutPosition > subjectListPosition && !app.includes('<FreeSearchShortcut placement="home" />'),
  "homepage exploration CTA sits after subject cards and is not duplicated in Resource View");
check(app.indexOf('<DataFreshnessBar', app.indexOf('id="neo-ilma-root"')) < classesPosition,
  "data freshness indicator stays above family classes and homepage exploration");
check(app.indexOf('<DashboardStats', worksheetPosition) > worksheetPosition,
  "statistics remain below the learning journey and optional exploration");

// CTA variants are deliberately different but use the same safe route.
check(shortcut.includes('placement?: "home" | "resource"') && shortcut.includes('onHome ? "p-4 sm:p-5"'),
  "same visual identity with compact home and full resource variants");
check(shortcut.includes('"free-search-home-shortcut"') && shortcut.includes('"free-search-shortcut"') &&
      shortcut.includes('"btn-open-free-search-home"') && shortcut.includes('"btn-open-free-search"'),
  "home and footer use separate DOM IDs");
check(shortcut.includes('bg-gradient-to-br from-slate-950') && shortcut.includes('bg-amber-300') &&
      shortcut.includes('Mode Eksplorasi'),
  "exploration has strong distinct identity from blue daily learning UI");
check(shortcut.includes('href={buildFreeSearchUrl(pathname)}') &&
      shortcut.includes('target="_blank"') && shortcut.includes('rel="noopener noreferrer"'),
  "homepage and resource CTA open a safe new tab");
check(freeLogic.includes('return `${pathname || "/"}?mode=${FREE_SEARCH_MODE}`'),
  "free search URL uses a dedicated mode without a class or semester");
check(app.includes('if (historyMode || freeSearchMode) return;') &&
      app.includes('if (urlClass && !historyMode && !freeSearchMode)'),
  "free explorer cannot overwrite family preferences");

// First visit should not force creating a family profile just to browse.
check(dialog.includes('id="btn-open-free-search-first-visit"') &&
      dialog.includes('href={buildFreeSearchUrl(') &&
      dialog.includes('target="_blank"') && dialog.includes('rel="noopener noreferrer"'),
  "first visit class dialog has optional free search in separate tab");
check(dialog.includes('max-h-[calc(100dvh-2rem)]') && dialog.includes('overflow-y-auto'),
  "dialog remains scrollable on small phone screens");
check(dialog.includes('Tab baru · tidak menyimpan pilihan kelas'),
  "first-visit alternative clearly explains separate tab and class preservation");

// Existing flows and UX language.
check(worksheet.indexOf('<FreeSearchShortcut') > worksheet.indexOf('<SubjectReturnShortcut'),
  "resource-view CTA still sits below return-to-subject shortcut");
check(worksheet.includes('<HistoricalOfferCard') && app.includes('<HistoricalExplorer') && app.includes('worksheets={displayedWorksheets}'),
  "historical journey remains intact");
check(worksheet.includes('Menampilkan semua') && worksheet.includes('<span>Sebelumnya</span>') &&
      worksheet.includes('<span>Berikutnya</span>'),
  "resource pagination labels are Indonesian");
check(packageJson.scripts.test.includes('test_v3_5_5_structure.mjs'),
  "new regression suite runs through npm test");
console.log(`V3.5.5 STRUCTURE TESTS: ${passed}/${passed} PASS`);
