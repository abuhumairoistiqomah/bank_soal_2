import type { Worksheet } from "../types";
import { filterWorksheetsByAcademicYear } from "./resourceFilters";
import { resourceMatchesSemester, type SmartLearningContext } from "./smartContext";

/**
 * The Resource View and its Bab/Topik/Jenis option counts must share
 * the exact same period scope.
 *
 * Historical URL behavior from V3.5 is preserved: when the selected year
 * is different from the current year, no implicit current-semester filter
 * is forced. Historical browsing gets an explicit semester picker in V3.5.2.
 */
export function scopeWorksheetsForResourceView(
  worksheets: Worksheet[],
  selectedAcademicYear: string,
  current: SmartLearningContext,
): Worksheet[] {
  const yearScoped = filterWorksheetsByAcademicYear(
    worksheets,
    selectedAcademicYear,
  );

  if (selectedAcademicYear !== current.academicYear) {
    return yearScoped;
  }

  return yearScoped.filter((worksheet) =>
    resourceMatchesSemester(worksheet.semester, current.semester),
  );
}
