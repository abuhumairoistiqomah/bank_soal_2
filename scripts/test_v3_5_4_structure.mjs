import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
const worksheet = readFileSync(new URL("../src/components/WorksheetList.tsx", import.meta.url), "utf8");
const shortcut = readFileSync(new URL("../src/components/FreeSearchShortcut.tsx", import.meta.url), "utf8");
const explorer = readFileSync(new URL("../src/components/FreeSearchExplorer.tsx", import.meta.url), "utf8");
const historical = readFileSync(new URL("../src/components/HistoricalOfferCard.tsx", import.meta.url), "utf8");
let count = 0;
function check(condition, label) {
  assert.ok(condition, label);
  console.log(`PASS ${label}`);
  count++;
}

check(shortcut.includes('"free-search-shortcut"') && shortcut.includes("Mode Eksplorasi"), "distinct free search CTA identity");
check(shortcut.includes("bg-gradient-to-br from-slate-950") && shortcut.includes("bg-amber-300"), "contrasting dark CTA and bright action");
check(shortcut.includes('"btn-open-free-search"') && shortcut.includes('target="_blank"') && shortcut.includes('rel="noopener noreferrer"'), "free CTA opens new tab safely");
check(shortcut.includes("Membuka tab baru"), "new tab behavior is visible to parents");
check(worksheet.indexOf("<FreeSearchShortcut") > worksheet.indexOf("<SubjectReturnShortcut"), "free CTA is below daily return shortcut");
check(worksheet.includes("<HistoricalOfferCard"), "historical offers remain present");
check(app.includes("if (freeSearchMode)") && app.includes("<FreeSearchExplorer worksheets={displayedWorksheets}"), "standalone explorer is routed independently");
check(app.includes("if (historyMode)") && app.includes("<HistoricalExplorer") && app.includes("worksheets={displayedWorksheets}"), "historical explorer still has independent route");
check(app.includes("if (historyMode || freeSearchMode) return;"), "auxiliary tabs never persist family class preferences");
check(app.includes("if (urlClass && !historyMode && !freeSearchMode)"), "auxiliary tab params never activate family class");
check(explorer.includes('id="free-year"') && explorer.includes('id="free-class"') && explorer.includes('id="free-subject"') && explorer.includes('id="free-semester"'), "free explorer has all primary filters");
check(explorer.includes('id="free-query"') && explorer.includes('id="free-sort"') && explorer.includes("MaterialFilterPanel"), "free explorer has search, sorting and advanced content filters");
check(explorer.includes("FREE_SEARCH_PAGE_SIZE") && explorer.includes('id="free-search-results"'), "free explorer keeps pagination and resource display");
check(historical.includes('target="_blank"'), "history offer still opens separate tab");
console.log(`${count} free-search structure checks PASS`);
