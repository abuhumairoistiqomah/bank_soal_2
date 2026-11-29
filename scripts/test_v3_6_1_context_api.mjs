import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  filterResourcesByContext,
  parseContextualFilters,
  responseContext,
} from "../src/utils/contextualApi.ts";

let passed = 0;
function check(statement, label) {
  assert.ok(statement, label);
  console.log(`PASS: ${label}`);
  passed++;
}
const rows = [
  { id: "Q-001", grade: "5 Inter - 5 MQ", academicYear: "2026-2027", semester: "1" },
  { id: "Q-002", grade: "5 Inter", academicYear: "2026-2027", semester: "" },
  { id: "Q-003", grade: "5 Inter", academicYear: "2026-2027", semester: "2" },
  { id: "Q-004", grade: "7 AE - 7 MQ", academicYear: "2026-2027", semester: "1" },
  { id: "Q-005", grade: "5 Inter", academicYear: "2025-2026", semester: "1" },
  { id: "Q-006", grade: "5 Inter", academicYear: "2026-2027", semester: "3" },
  { id: "Q-007", grade: "5 Inter, 5 MQ", academicYear: "2026-2027", semester: "ganjil" },
];
function parse(query) { return parseContextualFilters(new URLSearchParams(query)); }
function get(query) {
  const parsed = parse(query);
  assert.equal(parsed.ok, true);
  return filterResourcesByContext(rows, parsed.filters).map(row => row.id);
}

const noFilter = parse("");
check(noFilter.ok && !noFilter.active, "legacy request has no active filters");
check(filterResourcesByContext(rows, noFilter.filters) === rows, "legacy returns the original array unchanged");
check(get("class=5%20Inter&year=2026-2027&semester=1").join() === "Q-001,Q-002,Q-007", "AND class/year/semester, including general semester");
check(get("class=5%20MQ&year=2026-2027&semester=1").join() === "Q-001,Q-007", "joined/shared grade visible in MQ");
check(get("class=5%20Inter&year=2026-2027&semester=2").join() === "Q-002,Q-003", "semester 2 includes only semester 2 and blank");
check(get("class=7%20AE&semester=1").join() === "Q-004", "AE joined grade works");
check(get("class=7%20MQ&semester=1").join() === "Q-004", "MQ joined grade works");
check(get("year=2025-2026").join() === "Q-005", "year-only query works");
check(get("semester=1").join() === "Q-001,Q-002,Q-004,Q-005,Q-007", "semester-only across all classes/years");
check(get("semester=All").length === rows.length, "All semester preserves legacy full collection");
check(get("year=All&class=All&semester=All").length === rows.length, "All values are unfiltered");
check(get("academicYear=2025-2026").join() === "Q-005", "academicYear alias accepted");
check(parse("semester=3").ok === false, "invalid semester rejected explicitly");
check(parse("year=2026-2029").ok === false, "nonconsecutive year rejected explicitly");
check(parse("class=20%20Inter").ok === false, "impossible class rejected explicitly");
check(parse("class=7%20Inter").ok === false, "Inter grade outside allowed range rejected explicitly");
check(parse("class=7%20AE&class=7%20MQ").ok === false, "duplicate class rejected explicitly");
check(parse("year=2026-2027&academicYear=2025-2026").ok === false, "conflicting year aliases rejected explicitly");
check(parse("class=5%20inter").ok && parse("class=5%20inter").filters.className === "5 Inter", "class is normalized consistently");
check(responseContext({ className: "5 Inter", academicYear: "2026-2027", semester: "1" }, 3, 7).upstreamFiltered === false,
  "metadata truthfully discloses upstream not yet filtered");

const vercel = readFileSync(new URL("../api/worksheets.ts", import.meta.url), "utf8");
const express = readFileSync(new URL("../server.ts", import.meta.url), "utf8");
const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
const subjectHome = readFileSync(new URL("../src/components/SubjectHome.tsx", import.meta.url), "utf8");
check(vercel.includes("parseContextualFilters") && vercel.includes("filterResourcesByContext") && vercel.includes("context.active"), "Vercel uses shared contextual engine");
check(express.includes("parseContextualFilters") && express.includes("filterResourcesByContext") && express.includes("context.active"), "Express uses shared contextual engine");
check(vercel.includes('...(context.active ? {') && express.includes('...(context.active ? {'), "metadata is opt-in and legacy shape stays intact");
const daily = app.indexOf('<WorksheetList');
const bottom = subjectHome.indexOf('<FreeSearchShortcut placement="home" />');
const lastSubjectCard = subjectHome.indexOf('list.map((item)');
const stats = app.indexOf('<DashboardStats', daily);
check(daily >= 0 && bottom > lastSubjectCard && stats > daily && !app.includes('<FreeSearchShortcut placement="home" />'),
  "exploration sits at the bottom of Subject Home without duplicating Resource View CTA");
check(app.includes('id="neo-ilma-root"') && app.includes('<DataFreshnessBar'), "main page and freshness remain intact");
console.log(`V3.6.1 tests: ${passed}/${passed} passed`);
