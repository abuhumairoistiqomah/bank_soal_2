import {
  resourceMatchesClass,
  getTargetClasses,
  normalizeClassName,
  formatGradeDisplay,
} from "../src/utils/classTargets";
import {
  filterAndSearchWorksheets,
  getAvailableSubjects,
  getAvailableChapters,
  getAvailableTopics,
  getChapterCounts,
  getTopicCounts,
  getTypeCounts,
  getClassCounts,
  getWorksheetNumericId,
  sortWorksheetsByMode,
} from "../src/utils/resourceFilters";
import {
  resolveClassName,
  THREE_PROGRAMS,
  PROGRAM_GROUPS,
  CLASS_ORDER,
  ALL_SCHOOL_CLASSES,
} from "../src/utils/classConfig";
import { Worksheet } from "../src/types";
import {
  getAcademicYearForDate,
  getSemesterForDate,
  getSmartLearningContext,
  filterWorksheetsBySmartContext,
  resourceMatchesSemester,
  classifySemester,
} from "../src/utils/smartContext";
import { scopeWorksheetsForResourceView } from "../src/utils/periodScope";
import {
  activateClassPreference,
  addClassPreference,
  normalizeSavedClasses,
  removeClassPreference,
  sanitizeClassPreferences,
} from "../src/utils/classPreferences";
import {
  getGuidedDefaultClass,
  shouldShowClassSelectionGate,
} from "../src/utils/classSelection";
import {
  getSubjectHomeData,
} from "../src/utils/subjectHome";
import {
  returnToSubjectHomeFilters,
} from "../src/utils/parentNavigation";
import {
  buildHistoricalUrl,
  filterHistoricalResources,
  getHistoricalAcademicYears,
  getHistoricalSubjectNames,
  isHistoricalMode,
  parseHistoricalFilters,
  previousAcademicYear,
  serializeHistoricalFilters,
  type HistoricalFilters,
} from "../src/utils/historicalExplorer";

import {
  buildFreeSearchUrl,
  filterFreeSearchResources,
  isFreeSearchMode,
  parseFreeSearchFilters,
  serializeFreeSearchFilters,
  type FreeSearchFilters,
} from "../src/utils/freeSearch";

let passed = 0;
let failed = 0;

function assert(condition: boolean, testName: string, details?: string) {
  if (condition) {
    console.log(`✅ [PASS] ${testName}`);
    passed++;
  } else {
    console.error(`❌ [FAIL] ${testName}${details ? ` -> ${details}` : ""}`);
    failed++;
  }
}

console.log("==================================================");
console.log("RUNNING REVISED 6 MQ & TEST SUITE (TESTS A - G)");
console.log("==================================================\n");

// TEST A — 6 MQ SINGLE
console.log("--- TEST A: 6 MQ SINGLE ---");
const testA_db: Worksheet[] = [
  {
    id: "001",
    grade: "6 MQ",
    subject: "Math",
    chapter: "Fractions",
    topic: "Equivalent Fractions",
    type: "PDF",
    link: "https://example.com/001",
  },
];

const testA_results = filterAndSearchWorksheets(testA_db, {
  selectedClass: "6 MQ",
  selectedSubject: "All",
  selectedChapter: "All",
  selectedTopic: "All",
  selectedType: "All",
  searchQuery: "",
});

assert(
  testA_results.some((r) => r.id === "001"),
  "TEST A — 6 MQ Single: 001 appears when Class = 6 MQ is selected",
  `Found: ${JSON.stringify(testA_results.map((r) => r.id))}`
);

// TEST B — 6 INTER SHOULD NOT MATCH SINGLE 6 MQ
console.log("\n--- TEST B: 6 INTER SHOULD NOT MATCH SINGLE 6 MQ ---");
const testB_results = filterAndSearchWorksheets(testA_db, {
  selectedClass: "6 Inter",
  selectedSubject: "All",
  selectedChapter: "All",
  selectedTopic: "All",
  selectedType: "All",
  searchQuery: "",
});

assert(
  !testB_results.some((r) => r.id === "001") && testB_results.length === 0,
  "TEST B — 6 Inter should NOT match single 6 MQ: 001 does NOT appear",
  `Found: ${JSON.stringify(testB_results.map((r) => r.id))}`
);

// TEST C — SHARED 6 INTER / 6 MQ
console.log("\n--- TEST C: SHARED 6 INTER / 6 MQ ---");
const testC_db: Worksheet[] = [
  {
    id: "002",
    grade: "6 Inter - 6 MQ",
    subject: "Science",
    chapter: "Energy",
    topic: "Heat",
    type: "PDF",
    link: "https://example.com/002",
  },
];

const testC_interResults = filterAndSearchWorksheets(testC_db, {
  selectedClass: "6 Inter",
  selectedSubject: "All",
  selectedChapter: "All",
  selectedTopic: "All",
  selectedType: "All",
  searchQuery: "",
});

const testC_mqResults = filterAndSearchWorksheets(testC_db, {
  selectedClass: "6 MQ",
  selectedSubject: "All",
  selectedChapter: "All",
  selectedTopic: "All",
  selectedType: "All",
  searchQuery: "",
});

assert(
  testC_interResults.some((r) => r.id === "002"),
  "TEST C (Part 1) — Shared 6 Inter / 6 MQ: 002 appears when Class = 6 Inter is selected",
  `Found: ${JSON.stringify(testC_interResults.map((r) => r.id))}`
);

assert(
  testC_mqResults.some((r) => r.id === "002"),
  "TEST C (Part 2) — Shared 6 Inter / 6 MQ: 002 appears when Class = 6 MQ is selected",
  `Found: ${JSON.stringify(testC_mqResults.map((r) => r.id))}`
);

// TEST D — SUBJECT CASCADE FOR 6 MQ
console.log("\n--- TEST D: SUBJECT CASCADE FOR 6 MQ ---");
const testD_db: Worksheet[] = [
  {
    id: "003",
    grade: "6 Inter - 6 MQ",
    subject: "Science",
    chapter: "Energy",
    topic: "Heat",
    type: "PDF",
    link: "https://example.com/003",
  },
];

const testD_subjects = getAvailableSubjects(testD_db, "6 MQ");
assert(
  testD_subjects.includes("Science"),
  "TEST D — Subject cascade for 6 MQ: 'Science' is available in Subject dropdown for 6 MQ",
  `Available subjects: ${JSON.stringify(testD_subjects)}`
);

// TEST E — CHAPTER CASCADE FOR 6 MQ
console.log("\n--- TEST E: CHAPTER CASCADE FOR 6 MQ ---");
const testE_db: Worksheet[] = [
  {
    id: "004",
    grade: "6 Inter - 6 MQ",
    subject: "Science",
    chapter: "Energy",
    topic: "Heat",
    type: "PDF",
    link: "https://example.com/004",
  },
];

const testE_chapters = getAvailableChapters(testE_db, "6 MQ", "Science");
assert(
  testE_chapters.includes("Energy"),
  "TEST E — Chapter cascade for 6 MQ: 'Energy' is available in Chapter dropdown for 6 MQ -> Science",
  `Available chapters: ${JSON.stringify(testE_chapters)}`
);

// TEST F — COUNTING
console.log("\n--- TEST F: COUNTING ---");
const testF_db: Worksheet[] = [
  {
    id: "A",
    grade: "6 MQ",
    subject: "Math",
    chapter: "Ch1",
    topic: "T1",
    type: "PDF",
    link: "#",
  },
  {
    id: "B",
    grade: "6 Inter - 6 MQ",
    subject: "Math",
    chapter: "Ch2",
    topic: "T2",
    type: "PDF",
    link: "#",
  },
  {
    id: "C",
    grade: "6 Inter",
    subject: "Math",
    chapter: "Ch3",
    topic: "T3",
    type: "PDF",
    link: "#",
  },
];

const { counts: testF_counts, total: testF_total } = getClassCounts(testF_db);
assert(
  testF_counts["6 MQ"] === 2,
  "TEST F — 6 MQ count is 2",
  `Expected: 2, Got: ${testF_counts["6 MQ"]}`
);
assert(
  testF_counts["6 Inter"] === 2,
  "TEST F — 6 Inter count is 2",
  `Expected: 2, Got: ${testF_counts["6 Inter"]}`
);
assert(
  testF_total === 3,
  "TEST F — Total Resources is 3",
  `Expected: 3, Got: ${testF_total}`
);

// TEST G — CLASS NAVIGATION
console.log("\n--- TEST G: CLASS NAVIGATION ---");
const mqProgram = THREE_PROGRAMS.find((p) => p.id === "MQ");
assert(
  !!mqProgram,
  "TEST G — MQ Program definition exists in THREE_PROGRAMS"
);

if (mqProgram) {
  const group1 = mqProgram.levelGroups.find((g) => g.label.includes("1 - 6") || g.grades.includes(1));
  const group2 = mqProgram.levelGroups.find((g) => g.label.includes("7 - 12") || g.grades.includes(7));
  
  assert(
    !!group1 && JSON.stringify(group1.grades) === JSON.stringify([1, 2, 3, 4, 5, 6]),
    "TEST G — MQ Program visibly includes grades 1 2 3 4 5 6 in group 1",
    `Got: ${JSON.stringify(group1?.grades)}`
  );
  
  assert(
    !!group2 && JSON.stringify(group2.grades) === JSON.stringify([7, 8, 9, 10, 11, 12]),
    "TEST G — MQ Program visibly includes grades 7 8 9 10 11 12 in group 2",
    `Got: ${JSON.stringify(group2?.grades)}`
  );

  const resolved6MQ = resolveClassName(6, "MQ");
  assert(
    resolved6MQ === "6 MQ",
    "TEST G — Clicking MQ -> 6 sets selectedClass = '6 MQ'",
    `Expected: '6 MQ', Got: '${resolved6MQ}'`
  );
}

// EXTRA TEST: SEARCH WITH 6 MQ AND SHARED RESOURCE
console.log("\n--- EXTRA TEST: SEARCH & SHARED RESOURCE ---");
const searchTest_db: Worksheet[] = [
  {
    id: "005",
    grade: "6 Inter - 6 MQ",
    subject: "Math",
    chapter: "Fractions",
    topic: "Equivalent Fractions",
    type: "PDF",
    link: "https://example.com/005",
  },
  {
    id: "006",
    grade: "6 Inter",
    subject: "Math",
    chapter: "Fractions",
    topic: "Equivalent Fractions",
    type: "PDF",
    link: "https://example.com/006",
  },
];

const search_results = filterAndSearchWorksheets(searchTest_db, {
  selectedClass: "6 MQ",
  selectedSubject: "All",
  selectedChapter: "All",
  selectedTopic: "All",
  selectedType: "All",
  searchQuery: "fractions",
});

assert(
  search_results.some((r) => r.id === "005"),
  "Search Test — Selecting Class = 6 MQ and searching 'fractions' includes shared resource 005 (6 Inter - 6 MQ)",
  `Results: ${JSON.stringify(search_results.map((r) => r.id))}`
);

assert(
  !search_results.some((r) => r.id === "006"),
  "Search Test — Selecting Class = 6 MQ and searching 'fractions' excludes 006 (6 Inter only)",
  `Results: ${JSON.stringify(search_results.map((r) => r.id))}`
);

// EXTRA TEST: DISPLAY FORMAT
console.log("\n--- EXTRA TEST: DISPLAY FORMAT ---");
const formattedMulti = formatGradeDisplay("6 Inter - 6 MQ");
assert(
  formattedMulti === "6 Inter · 6 MQ",
  "Display Format — '6 Inter - 6 MQ' formats as '6 Inter · 6 MQ'",
  `Got: ${formattedMulti}`
);

// ==================================================
// V3.1 — SEMESTER + SMART CONTEXT FOUNDATION
// ==================================================
console.log("\n--- V3.1: SMART CONTEXT FOUNDATION ---");

assert(
  getAcademicYearForDate(new Date(2026, 9, 18)) === "2026-2027",
  "V3.1 — October 2026 resolves Academic Year 2026-2027"
);

assert(
  getAcademicYearForDate(new Date(2027, 1, 10)) === "2026-2027",
  "V3.1 — February 2027 remains Academic Year 2026-2027"
);

assert(
  getSemesterForDate(new Date(2026, 9, 18)) === "1",
  "V3.1 — July-December resolves Semester 1"
);

assert(
  getSemesterForDate(new Date(2027, 1, 10)) === "2",
  "V3.1 — January-June resolves Semester 2"
);

assert(
  resourceMatchesSemester("", "1") &&
    resourceMatchesSemester("", "2"),
  "V3.1 — Blank Semester is universal in both semesters"
);

assert(
  resourceMatchesSemester("1", "1") &&
    !resourceMatchesSemester("2", "1"),
  "V3.1 — Semester 1 context excludes Semester 2"
);

const v31ContextDb: Worksheet[] = [
  {
    id: "V31-1",
    grade: "5 Inter",
    subject: "Math",
    chapter: "A",
    topic: "A",
    type: "PDF",
    link: "#1",
    academicYear: "2026-2027",
    semester: "1",
  },
  {
    id: "V31-2",
    grade: "5 Inter",
    subject: "Science",
    chapter: "B",
    topic: "B",
    type: "PDF",
    link: "#2",
    academicYear: "2026-2027",
    semester: "2",
  },
  {
    id: "V31-3",
    grade: "5 Inter",
    subject: "English",
    chapter: "C",
    topic: "C",
    type: "PDF",
    link: "#3",
    academicYear: "2026-2027",
    semester: "",
  },
  {
    id: "V31-4",
    grade: "4 Inter",
    subject: "Math",
    chapter: "D",
    topic: "D",
    type: "PDF",
    link: "#4",
    academicYear: "2026-2027",
    semester: "1",
  },
  {
    id: "V31-5",
    grade: "5 Inter",
    subject: "Math",
    chapter: "E",
    topic: "E",
    type: "PDF",
    link: "#5",
    academicYear: "2025-2026",
    semester: "1",
  },
];

const v31Context = getSmartLearningContext(new Date(2026, 9, 18));
const v31Filtered = filterWorksheetsBySmartContext(v31ContextDb, {
  ...v31Context,
  selectedClass: "5 Inter",
});

assert(
  JSON.stringify(v31Filtered.map((item) => item.id).sort()) ===
    JSON.stringify(["V31-1", "V31-3"]),
  "V3.1 — Smart Context = Year + Class + active Semester + universal blank",
  `Found: ${JSON.stringify(v31Filtered.map((item) => item.id))}`
);

const v31FilterCriteriaResult = filterAndSearchWorksheets(v31ContextDb, {
  selectedAcademicYear: "2026-2027",
  selectedSemester: "1",
  selectedClass: "5 Inter",
  selectedSubject: "All",
  selectedChapter: "All",
  selectedTopic: "All",
  selectedType: "All",
  searchQuery: "",
});

assert(
  JSON.stringify(v31FilterCriteriaResult.map((item) => item.id).sort()) ===
    JSON.stringify(["V31-1", "V31-3"]),
  "V3.1 — Existing filter engine accepts optional Semester without breaking V2",
  `Found: ${JSON.stringify(v31FilterCriteriaResult.map((item) => item.id))}`
);




// ============================================================
// V3.2 — KELAS ANAK SAYA / MULTI-CLASS PREFERENCES
// ============================================================
console.log("\n--- V3.2: KELAS ANAK SAYA ---");

const v32Normalized = normalizeSavedClasses([
  "5 inter",
  "5 Inter",
  "7 MQ",
  "NOT A CLASS",
]);

assert(
  JSON.stringify(v32Normalized) ===
    JSON.stringify(["5 Inter", "7 MQ"]),
  "V3.2 — saved classes are canonical, unique, and reject invalid classes",
  `Got: ${JSON.stringify(v32Normalized)}`
);

const v32Added = addClassPreference(
  { savedClasses: ["3 Inter"], activeClass: "3 Inter" },
  "5 Inter",
  true,
);

assert(
  JSON.stringify(v32Added.savedClasses) ===
    JSON.stringify(["3 Inter", "5 Inter"]) &&
    v32Added.activeClass === "5 Inter",
  "V3.2 — adding a class saves and activates it",
  `Got: ${JSON.stringify(v32Added)}`
);

const v32Activated = activateClassPreference(
  v32Added,
  "7 MQ",
);

assert(
  v32Activated.savedClasses.includes("7 MQ") &&
    v32Activated.activeClass === "7 MQ",
  "V3.2 — activating a valid new class also remembers it",
  `Got: ${JSON.stringify(v32Activated)}`
);

const v32Removed = removeClassPreference(
  v32Activated,
  "7 MQ",
);

assert(
  !v32Removed.savedClasses.includes("7 MQ") &&
    v32Removed.activeClass === "3 Inter",
  "V3.2 — removing the active class falls back to the first saved class",
  `Got: ${JSON.stringify(v32Removed)}`
);

const v32Sanitized = sanitizeClassPreferences({
  savedClasses: ["4 Inter", "6 MQ"],
  activeClass: "12 AE",
});

assert(
  v32Sanitized.activeClass === "4 Inter",
  "V3.2 — invalid/non-saved active class safely falls back to a saved class",
  `Got: ${JSON.stringify(v32Sanitized)}`
);



// ============================================================
// V3.3 — GUIDED CLASS SELECTION / RESOURCE GATE
// ============================================================
console.log("\n--- V3.3: GUIDED CLASS SELECTION ---");

assert(
  shouldShowClassSelectionGate(undefined) &&
    shouldShowClassSelectionGate("") &&
    !shouldShowClassSelectionGate("5 Inter"),
  "V3.3 — resource gate is active only while no class is selected",
);

assert(
  getGuidedDefaultClass(["5 inter", "7 MQ"]) ===
    "5 Inter",
  "V3.3 — guided dialog prefers the first saved family class",
  `Got: ${getGuidedDefaultClass(["5 inter", "7 MQ"])}`
);

assert(
  getGuidedDefaultClass([]) === "1 Inter",
  "V3.3 — first visit falls back to the first canonical school class",
  `Got: ${getGuidedDefaultClass([])}`
);



// ============================================================
// V3.4 — SUBJECT HOME
// ============================================================
console.log("\n--- V3.4: SUBJECT HOME ---");

const v34Worksheets = [
  {
    id: "Q-900001",
    grade: "5 Inter",
    subject: "MATH",
    chapter: "Fractions",
    topic: "Fractions",
    taskName: "Math S1",
    type: "Worksheets PDF",
    link: "https://example.com/math-s1",
    academicYear: "2026-2027",
    semester: "1",
  },
  {
    id: "Q-900002",
    grade: "5 Inter",
    subject: "SCIENCE",
    chapter: "Matter",
    topic: "Matter",
    taskName: "Science General",
    type: "Ringkasan Materi",
    link: "https://example.com/science-general",
    academicYear: "2026-2027",
    semester: "",
  },
  {
    id: "Q-900003",
    grade: "5 Inter",
    subject: "ARABIC",
    chapter: "Vocabulary",
    topic: "Vocabulary",
    taskName: "Arabic S2",
    type: "Worksheets PDF",
    link: "https://example.com/arabic-s2",
    academicYear: "2026-2027",
    semester: "2",
  },
  {
    id: "Q-900004",
    grade: "5 Inter",
    subject: "ENGLISH",
    chapter: "Review",
    topic: "Review",
    taskName: "Old English",
    type: "Worksheets PDF",
    link: "https://example.com/old-english",
    academicYear: "2025-2026",
    semester: "1",
  },
  {
    id: "Q-900005",
    grade: "4 Inter",
    subject: "MATH",
    chapter: "Time",
    topic: "Time",
    taskName: "Other Class",
    type: "Worksheets PDF",
    link: "https://example.com/other-class",
    academicYear: "2026-2027",
    semester: "1",
  },
] as any;

const v34SubjectHome =
  getSubjectHomeData(
    v34Worksheets,
    "5 Inter",
    new Date("2026-10-18T12:00:00"),
  );

assert(
  v34SubjectHome.context.academicYear ===
    "2026-2027" &&
    v34SubjectHome.context.semester === "1",
  "V3.4 — Subject Home resolves the active Academic Year and Semester",
  JSON.stringify(v34SubjectHome.context)
);

assert(
  v34SubjectHome.total === 2,
  "V3.4 — Subject Home includes current Semester + blank Semester only",
  `Got total: ${v34SubjectHome.total}`
);

// V3.5.1 intentionally supersedes V3.4's subject visibility rule:
// subjects from older years or the opposite semester remain in the catalog,
// but their active-period material count is zero.
assert(
  v34SubjectHome.list
    .filter((item) => item.count > 0)
    .map((item) => item.name)
    .sort()
    .join("|") ===
    ["MATH", "SCIENCE"].sort().join("|"),
  "V3.4/V3.5.1 — active material counts still reflect only the current period",
  JSON.stringify(v34SubjectHome.list)
);

assert(
  v34SubjectHome.list.some((item) => item.name === "ARABIC" && item.count === 0) &&
  v34SubjectHome.list.some((item) => item.name === "ENGLISH" && item.count === 0),
  "V3.4/V3.5.1 — out-of-period subjects remain visible as zero-material cards",
  JSON.stringify(v34SubjectHome.list)
);



// ============================================================
// V3.5 — PARENT RESOURCE VIEW / NEWEST-FIRST SORT
// ============================================================
console.log("\n--- V3.5: PARENT RESOURCE VIEW SORTING ---");

const v35SortRows = [
  {
    id: "Q-000381",
    grade: "4 Inter",
    subject: "SCIENCE",
    chapter: "Matter",
    topic: "Matter",
    taskName: "Matter",
    type: "PDF",
    link: "#381",
  },
  {
    id: "Q-002297",
    grade: "4 Inter",
    subject: "SCIENCE",
    chapter: "Animals",
    topic: "Animals",
    taskName: "Animals",
    type: "PDF",
    link: "#2297",
  },
  {
    id: "Q-001418",
    grade: "4 Inter",
    subject: "SCIENCE",
    chapter: "Energy",
    topic: "Energy",
    taskName: "Energy",
    type: "PDF",
    link: "#1418",
  },
] as any;

assert(
  getWorksheetNumericId("Q-002297") === 2297,
  "V3.5 — numeric resource ID parser reads the final sequence correctly",
  `Got: ${getWorksheetNumericId("Q-002297")}`
);

assert(
  sortWorksheetsByMode(
    v35SortRows,
    "newest",
    "4 Inter",
  )
    .map((item) => item.id)
    .join("|") ===
    "Q-002297|Q-001418|Q-000381",
  "V3.5 — default newest sort uses highest resource ID first",
);

assert(
  sortWorksheetsByMode(
    v35SortRows,
    "oldest",
    "4 Inter",
  )
    .map((item) => item.id)
    .join("|") ===
    "Q-000381|Q-001418|Q-002297",
  "V3.5 — manual oldest sort uses lowest resource ID first",
);

assert(
  sortWorksheetsByMode(
    v35SortRows,
    "title",
    "4 Inter",
  )
    .map((item) => item.taskName)
    .join("|") ===
    "Animals|Energy|Matter",
  "V3.5 — manual title sort orders resource titles A-Z",
);


// ============================================================
// V3.5.1 — ALL OBSERVED SUBJECTS + PERIOD-CONSISTENT FILTERS
// ============================================================
console.log("\n--- V3.5.1: SUBJECT CATALOG + SEMESTER FILTERS ---");

const v351Rows: Worksheet[] = [
  {id: "Q-1", grade: "2 Inter", subject: "MATH", chapter: "Numbers", topic: "Addition", type: "PDF", link: "#1", academicYear: "2025-2026", semester: "2"},
  {id: "Q-2", grade: "2 Inter", subject: "SCIENCE", chapter: "Plants", topic: "Leaves", type: "PDF", link: "#2", academicYear: "2026-2027", semester: "1"},
  {id: "Q-3", grade: "2 Inter", subject: "SCIENCE", chapter: "Animals", topic: "Cats", type: "Digital", link: "#3", academicYear: "2026-2027", semester: "2"},
  {id: "Q-4", grade: "2 Inter", subject: "ENGLISH", chapter: "General", topic: "English", type: "PDF", link: "#4", academicYear: "2026-2027", semester: ""},
  {id: "Q-5", grade: "2 Inter - 2 MQ", subject: "ARABIC", chapter: "Letters", topic: "Alif", type: "PDF", link: "#5", academicYear: "2025-2026", semester: "1"},
  {id: "Q-6", grade: "3 Inter", subject: "HISTORY", chapter: "Other class", topic: "Old", type: "PDF", link: "#6", academicYear: "2026-2027", semester: "1"},
  {id: "Q-7", grade: "2 Inter", subject: "SCIENCE", chapter: "Invalid chapter", topic: "Invalid topic", type: "Image", link: "#7", academicYear: "2026-2027", semester: "3"},
];
const v351Date = new Date("2026-10-19T12:00:00");
const v351Context = getSmartLearningContext(v351Date);
const v351Home = getSubjectHomeData(v351Rows, "2 Inter", v351Date, {});
const v351ByName = (name: string) => v351Home.list.find(x => x.name === name);

assert(v351ByName("MATH")?.count === 0,
  "V3.5.1 — MATH stays visible even though only previous-year resources exist");
assert(v351ByName("SCIENCE")?.count === 1,
  "V3.5.1 — current-period SCIENCE counts only Semester 1");
assert(v351ByName("ENGLISH")?.count === 1,
  "V3.5.1 — general/blank Semester resources count toward current period");
assert(v351ByName("ARABIC")?.count === 0,
  "V3.5.1 — shared-grade historic subject appears in 2 Inter with zero count");
assert(!v351ByName("HISTORY"),
  "V3.5.1 — subjects belonging to another class are never leaked");
assert(v351Home.total === 2 && v351Home.availableCount === 2 && v351Home.unavailableCount === 2,
  "V3.5.1 — summary counts distinguish active materials from empty subjects",
  JSON.stringify(v351Home));

const v351CatalogHome = getSubjectHomeData(
  v351Rows,
  "2 Inter",
  v351Date,
  {"2 Inter": ["MATH", "ISLAMIC STUDIES"]},
);
assert(v351CatalogHome.list.some(x => x.name === "ISLAMIC STUDIES" && x.count === 0),
  "V3.5.1 — verified official catalog can supply subjects absent from MASTER");
assert(v351CatalogHome.list.filter(x => x.name.toLowerCase() === "math").length === 1,
  "V3.5.1 — catalog and resource history do not double-count the same subject");

const v351Period = scopeWorksheetsForResourceView(
  v351Rows,
  "2026-2027",
  v351Context,
);
const v351Chapters = getChapterCounts(v351Period, "2 Inter", "SCIENCE");
assert(v351Chapters.list.length === 1 && v351Chapters.list[0].name === "Plants",
  "V3.5.1 — Chapter dropdown contains no other-semester or invalid-semester chapters",
  JSON.stringify(v351Chapters));
assert(getTopicCounts(v351Period, "2 Inter", "SCIENCE", "Plants").list[0].name === "Leaves",
  "V3.5.1 — Topic options share the same period scope");
assert(getTypeCounts(v351Period, "2 Inter", "SCIENCE", "Plants", "Leaves").list[0].name === "PDF",
  "V3.5.1 — File Type options share the same period scope");
assert(filterAndSearchWorksheets(v351Rows, {
    selectedAcademicYear: "2026-2027", selectedSemester: "1",
    selectedClass: "2 Inter", selectedSubject: "SCIENCE",
    selectedChapter: "All", selectedTopic: "All", selectedType: "All", searchQuery: ""
  }).map(x=>x.id).join("|") === "Q-2",
  "V3.5.1 — resource results match period-scoped chapter counts");
assert(scopeWorksheetsForResourceView(v351Rows, "2025-2026", v351Context).some(x=>x.id === "Q-1"),
  "V3.5.1 — historical year is not accidentally restricted to the current semester");

assert(classifySemester("") === "general" && classifySemester("3") === "invalid",
  "V3.5.1 — invalid Semester values differ from intentional blanks");
assert(resourceMatchesSemester("", "1") && resourceMatchesSemester("", "2"),
  "V3.5.1 — blank Semester remains universal");
assert(!resourceMatchesSemester("3", "1") && !resourceMatchesSemester("3", "2"),
  "V3.5.1 — invalid resource Semester never masquerades as general material");
assert(!resourceMatchesSemester("1", "3"),
  "V3.5.1 — invalid Semester filter never silently becomes unrestricted");
assert(filterAndSearchWorksheets(v351Rows, {
    selectedAcademicYear: "2026-2027", selectedSemester: "1",
    selectedClass: "2 Inter", selectedSubject: "SCIENCE",
    selectedChapter: "All", selectedTopic: "All", selectedType: "All", searchQuery: "semester umum"
  }).length === 0,
  "V3.5.1 — search never indexes invalid Semester 3 as 'semester umum'");

// ============================================================
// V3.5.2 — HISTORICAL LEARNING JOURNEY
// ============================================================
console.log("\n--- V3.5.2: HISTORICAL LEARNING JOURNEY ---");

const historicalCurrentYear = "2026-2027";
const historicalRows: Worksheet[] = [
  {id: "Q-000100", grade: "2 Inter", subject: "MATH", chapter: "Numbers", topic: "Addition", taskName:"Review Addition", type:"PDF", link:"#100", uploader:"Sony", academicYear:"2025-2026", semester:"1"},
  {id: "Q-000180", grade: "2 Inter", subject: "MATH", chapter: "Numbers", topic: "Subtraction", taskName:"Review Subtraction", type:"PDF", link:"#180", uploader:"Sony", academicYear:"2025-2026", semester:""},
  {id: "Q-000190", grade: "2 Inter", subject: "MATH", chapter: "Numbers", topic: "Multiplication", type:"PDF", link:"#190", academicYear:"2025-2026", semester:"2"},
  {id: "Q-000200", grade: "2 Inter", subject: "SCIENCE", chapter: "Animals", topic: "Cats", type:"PDF", link:"#200", academicYear:"2025-2026", semester:"1"},
  {id: "Q-000300", grade: "2 Inter", subject: "MATH", chapter: "Fractions", topic: "Current", type:"PDF", link:"#300", academicYear:"2026-2027", semester:"1"},
  {id: "Q-000400", grade: "3 Inter", subject: "MATH", chapter: "Numbers", topic: "Other class", type:"PDF", link:"#400", academicYear:"2025-2026", semester:"1"},
  {id: "Q-000500", grade: "2 Inter - 2 MQ", subject: "ARABIC", chapter: "Letters", topic: "Alif", type:"PDF", link:"#500", academicYear:"2025-2026", semester:"1"},
  {id: "Q-000520", grade: "2 Inter", subject: "MATH", chapter: "Numbers", topic: "Legacy", type:"PDF", link:"#520", academicYear:"2024-2025", semester:"1"},
  {id: "Q-000600", grade: "2 Inter", subject: "MATH", chapter: "Numbers", topic: "Broken", type:"PDF", link:"#600", academicYear:"2025-2026", semester:"3"},
];
const historyUrl = buildHistoricalUrl("/", "2 Inter", "MATH", historicalCurrentYear);
const parsedHistory = parseHistoricalFilters(historyUrl.split("?")[1], historicalCurrentYear);
const historicalFilter: HistoricalFilters = {
  ...parsedHistory,
  selectedClass: "2 Inter",
  subject: "MATH",
};

assert(previousAcademicYear(historicalCurrentYear) === "2025-2026",
  "V3.5.2 — historical default selects previous school year");
assert(isHistoricalMode("?mode=history&class=2%20Inter") && !isHistoricalMode("?class=2%20Inter"),
  "V3.5.2 — history mode is explicit and does not hijack normal family route");
assert(historyUrl.includes("mode=history") && historyUrl.includes("class=2+Inter") && historyUrl.includes("subject=MATH") && historyUrl.includes("semester=All"),
  "V3.5.2 — offer link carries class/subject/previous year/all semesters");
assert(parsedHistory.selectedClass === "2 Inter" && parsedHistory.subject === "MATH" && parsedHistory.academicYear === "2025-2026" && parsedHistory.semester === "All",
  "V3.5.2 — new tab restores complete context from URL", JSON.stringify(parsedHistory));
assert(parseHistoricalFilters("?mode=history&year=2026-2027&class=2+Inter", historicalCurrentYear).academicYear === "2025-2026",
  "V3.5.2 — historical page refuses current school year");
assert(parseHistoricalFilters("?mode=history&year=2027-2028", historicalCurrentYear).academicYear === "2025-2026",
  "V3.5.2 — historical page refuses future school year");
assert(parseHistoricalFilters("?mode=history&semester=3", historicalCurrentYear).semester === "All",
  "V3.5.2 — invalid semester query is sanitized");
assert(getHistoricalAcademicYears(historicalRows, historicalCurrentYear).join("|") === "2025-2026|2024-2025",
  "V3.5.2 — year dropdown is dynamic, descending, and excludes current year");
assert(getHistoricalSubjectNames(historicalRows, "2 MQ", historicalCurrentYear).includes("ARABIC"),
  "V3.5.2 — shared grade is visible in historical subject options");
assert(filterHistoricalResources(historicalRows, historicalFilter, historicalCurrentYear).map(x=>x.id).join("|") === "Q-000190|Q-000180|Q-000100",
  "V3.5.2 — results show only previous-year class + subject, newest first, invalid semester omitted",
  JSON.stringify(filterHistoricalResources(historicalRows, historicalFilter, historicalCurrentYear).map(x=>x.id)));
assert(filterHistoricalResources(historicalRows, {...historicalFilter, semester: "1"}, historicalCurrentYear).map(x=>x.id).join("|") === "Q-000180|Q-000100",
  "V3.5.2 — Semester 1 includes blank/general but excludes Semester 2");
assert(filterHistoricalResources(historicalRows, {...historicalFilter, semester: "2"}, historicalCurrentYear).map(x=>x.id).join("|") === "Q-000190|Q-000180",
  "V3.5.2 — Semester 2 includes blank/general but excludes Semester 1");
assert(filterHistoricalResources(historicalRows, {...historicalFilter, query: "review; Sony"}, historicalCurrentYear).length === 2,
  "V3.5.2 — semicolon AND search/uploader works in historical tab");
assert(filterHistoricalResources(historicalRows, {...historicalFilter, academicYear: "2024-2025"}, historicalCurrentYear).length === 1,
  "V3.5.2 — older historical year selection is supported");
assert(filterHistoricalResources(historicalRows, {...historicalFilter, selectedClass: "2 MQ", subject: "ARABIC"}, historicalCurrentYear).length === 1,
  "V3.5.2 — shared-grade resource included for alternate class");
assert(filterHistoricalResources(historicalRows, {...historicalFilter, academicYear: "2026-2027"}, historicalCurrentYear).length === 0,
  "V3.5.2 — no accidental current-year resource leakage");
assert(serializeHistoricalFilters("/", {...historicalFilter, semester: "2", query: "review; Sony", sort: "title"}).includes("semester=2"),
  "V3.5.2 — changing historical filters maintains shareable query URL");

// ============================================================
// V3.5.3 — RETURN TO SUBJECT HOME
// ============================================================
console.log("\n--- V3.5.3: BOTTOM SUBJECT NAVIGATION ---");

const v353Before = {
  academicYear: "2026-2027",
  class: "5 Inter",
  subject: "MATH",
  chapter: "Numbers",
  topic: "Addition",
  type: "PDF",
};
const v353Returned = returnToSubjectHomeFilters(v353Before);
assert(
  v353Returned.class === "5 Inter" &&
    v353Returned.academicYear === "2026-2027",
  "V3.5.3 — back shortcut preserves active class and Academic Year",
  JSON.stringify(v353Returned),
);
assert(
  v353Returned.subject === "All" &&
    v353Returned.chapter === "All" &&
    v353Returned.topic === "All" &&
    v353Returned.type === "All",
  "V3.5.3 — back shortcut clears subject and subordinate filters",
  JSON.stringify(v353Returned),
);
assert(
  v353Before.subject === "MATH" && v353Before.chapter === "Numbers",
  "V3.5.3 — navigation does not mutate existing filter state",
);
assert(
  returnToSubjectHomeFilters(v353Returned).class === "5 Inter" &&
    returnToSubjectHomeFilters(v353Returned).subject === "All",
  "V3.5.3 — repeated return actions are safe and idempotent",
);
assert(
  filterAndSearchWorksheets(historicalRows, {
    selectedAcademicYear: "2026-2027",
    selectedSemester: "1",
    selectedClass: v353Returned.class,
    selectedSubject: v353Returned.subject,
    selectedChapter: v353Returned.chapter,
    selectedTopic: v353Returned.topic,
    selectedType: v353Returned.type,
    searchQuery: "",
  }).length === 0,
  "V3.5.3 — return preserves class boundaries (no cross-class resources)",
);


// ============================================================
// V3.5.4 — FREE SEARCH / DISTINCT NEW-TAB JOURNEY
// ============================================================
console.log("\n--- V3.5.4: PENCARIAN BEBAS ---");

const freeRows: Worksheet[] = [
  { id: "Q-000100", grade: "2 Inter", subject: "MATH", chapter: "Numbers", topic: "Addition", taskName: "Review Addition", type: "PDF", uploader: "Sony", link: "#100", academicYear: "2025-2026", semester: "1" },
  { id: "Q-000180", grade: "2 Inter", subject: "MATH", chapter: "Numbers", topic: "Subtraction", taskName: "Review Subtraction", type: "PDF", uploader: "Sony", link: "#180", academicYear: "2025-2026", semester: "" },
  { id: "Q-000190", grade: "2 Inter", subject: "MATH", chapter: "Numbers", topic: "Multiplication", taskName: "Times", type: "PDF", uploader: "Salsa", link: "#190", academicYear: "2025-2026", semester: "2" },
  { id: "Q-000300", grade: "2 Inter", subject: "SCIENCE", chapter: "Matter", topic: "Solid", taskName: "Matter", type: "PDF", link: "#300", academicYear: "2026-2027", semester: "1" },
  { id: "Q-000400", grade: "3 Inter", subject: "MATH", chapter: "Numbers", topic: "Counting", type: "PDF", link: "#400", academicYear: "2026-2027", semester: "2" },
  { id: "Q-000500", grade: "2 Inter - 2 MQ", subject: "ARABIC", chapter: "Letters", topic: "Alif", type: "PDF", link: "#500", academicYear: "2025-2026", semester: "1" },
  { id: "Q-000600", grade: "2 Inter", subject: "MATH", chapter: "Numbers", topic: "Broken", type: "PDF", link: "#600", academicYear: "2025-2026", semester: "3" },
];
const freeUrl = buildFreeSearchUrl("/neo-ilma");
const initialFree = parseFreeSearchFilters("?mode=free");

assert(isFreeSearchMode("?mode=free") && !isHistoricalMode("?mode=free"),
  "V3.5.4 — free route is explicit and distinct from historical route");
assert(!isFreeSearchMode("?mode=history") && !isFreeSearchMode("?class=2+Inter"),
  "V3.5.4 — free route cannot accidentally hijack history or daily routes");
assert(freeUrl === "/neo-ilma?mode=free" && !freeUrl.includes("class="),
  "V3.5.4 — new tab URL does not carry family's active class");
assert(initialFree.selectedClass === "All" && initialFree.subject === "All" &&
  initialFree.academicYear === "All" && initialFree.semester === "All" &&
  initialFree.sort === "newest",
  "V3.5.4 — explorer starts unrestricted, newest-first");
assert(filterFreeSearchResources(freeRows, initialFree).map((x) => x.id).join("|") ===
  "Q-000500|Q-000400|Q-000300|Q-000190|Q-000180|Q-000100",
  "V3.5.4 — global search includes all valid-year/class/subject/semester materials and excludes invalid semester");
assert(filterFreeSearchResources(freeRows, {...initialFree, selectedClass: "2 MQ"}).map((x) => x.id).join("|") === "Q-000500",
  "V3.5.4 — shared grade resolves to the alternate class");
assert(filterFreeSearchResources(freeRows, {...initialFree, academicYear: "2025-2026"}).length === 4,
  "V3.5.4 — academic year selector scopes the entire bank");
assert(filterFreeSearchResources(freeRows, {...initialFree, semester: "1", subject: "MATH"}).map((x) => x.id).join("|") === "Q-000180|Q-000100",
  "V3.5.4 — Semester 1 also includes general materials");
assert(filterFreeSearchResources(freeRows, {...initialFree, semester: "2", subject: "MATH"}).map((x) => x.id).join("|") === "Q-000400|Q-000190|Q-000180",
  "V3.5.4 — Semester 2 includes general but excludes semester 1");
assert(filterFreeSearchResources(freeRows, {...initialFree, query: "review; sony"}).length === 2,
  "V3.5.4 — multi-keyword AND search matches title and uploader");
assert(filterFreeSearchResources(freeRows, {...initialFree, subject: "SCIENCE", selectedClass: "2 Inter"}).map((x) => x.id).join("|") === "Q-000300",
  "V3.5.4 — class and subject filters can be combined");
assert(filterFreeSearchResources(freeRows, {...initialFree, sort: "oldest"})[0].id === "Q-000100",
  "V3.5.4 — manual sort oldest-first works in global explorer");
assert(filterFreeSearchResources(freeRows, {...initialFree, subject: "ARABIC", chapter: "Letters", topic: "Alif", type: "PDF"}).length === 1,
  "V3.5.4 — advanced chapter/topic/type filters work");
const fullFreeFilters: FreeSearchFilters = {
  ...initialFree, selectedClass: "2 Inter", academicYear: "2025-2026",
  subject: "MATH", semester: "2", chapter: "Numbers", topic: "Subtraction",
  type: "PDF", query: "review; sony", sort: "title",
};
const serializedFree = serializeFreeSearchFilters("/", fullFreeFilters);
const reparsedFree = parseFreeSearchFilters(serializedFree);
assert(JSON.stringify(reparsedFree) === JSON.stringify(fullFreeFilters),
  "V3.5.4 — explorer filters roundtrip via shareable URL without family prefs");
assert(parseFreeSearchFilters("?mode=free&semester=3&class=Fake&sort=random").semester === "All" &&
  parseFreeSearchFilters("?mode=free&semester=3&class=Fake&sort=random").selectedClass === "All",
  "V3.5.4 — invalid semester, class, and sort URL params are sanitized");
assert(filterFreeSearchResources(freeRows, initialFree).length === 6 && freeRows.length === 7,
  "V3.5.4 — filtering does not modify source resource array");

console.log("\n==================================================");
console.log(`TEST SUMMARY: ${passed} passed, ${failed} failed.`);
console.log("==================================================");

if (failed > 0) {
  process.exit(1);
}
