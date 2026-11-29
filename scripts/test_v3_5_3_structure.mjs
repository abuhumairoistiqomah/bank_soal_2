import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const worksheetList = readFileSync(new URL("../src/components/WorksheetList.tsx", import.meta.url), "utf8");
const subjectHome = readFileSync(new URL("../src/components/SubjectHome.tsx", import.meta.url), "utf8");
const bottom = readFileSync(new URL("../src/components/SubjectReturnShortcut.tsx", import.meta.url), "utf8");
const offer = readFileSync(new URL("../src/components/HistoricalOfferCard.tsx", import.meta.url), "utf8");
let passed = 0;
function check(value, description) {
  assert.ok(value, description);
  passed++;
  console.log(`PASS ${description}`);
}

check(worksheetList.includes("<SubjectReturnShortcut") && worksheetList.indexOf("<SubjectReturnShortcut") > worksheetList.indexOf('id="pagination-controls"'), "footer shortcut follows the pagination controls");
check(worksheetList.indexOf("<SubjectReturnShortcut") > worksheetList.indexOf("<HistoricalOfferCard"), "footer shortcut follows historical offer cards");
check(!worksheetList.includes("{currentPage === totalPages && (\n                  <SubjectReturnShortcut"), "footer shortcut is NOT restricted to last page");
check(worksheetList.includes("subjectPeriodTotal === 0") && worksheetList.includes("<EmptyState"), "empty-subject and zero-result branches remain available above footer");
check(worksheetList.includes("returnToSubjectHomeFilters(prev)"), "navigation uses the shared reset helper");
check(worksheetList.includes("returnToSubjectHomePendingRef.current = true") && worksheetList.includes('document.getElementById("subject-home")'), "return action scrolls to rendered Subject Home");
check(worksheetList.includes('heading?.focus({ preventScroll: true })') && subjectHome.includes('tabIndex={-1}'), "return action restores accessible heading focus");
check(subjectHome.includes('scroll-mt-24'), "sticky header scroll offset is present");
check(worksheetList.includes('handleReturnToSubjectHome()'), "top return button uses same navigation behavior");
check(bottom.includes('id="btn-return-subject-home-bottom"') && bottom.includes('onClick={onReturn}'), "bottom action is wired and keyboard accessible");
check(offer.includes('target="_blank"') && offer.includes('rel="noopener noreferrer"'), "V3.5.2 historical offer still opens safely in new tab");
console.log(`${passed} structure / integration checks PASS`);
