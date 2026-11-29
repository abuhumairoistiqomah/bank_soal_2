import type { Worksheet } from "../types";
import {
  getSubjectCounts,
  normalizeSubject,
  type OptionWithCount,
} from "./resourceFilters";
import { normalizeClassName } from "./classTargets";
import { SUBJECT_CATALOG_BY_CLASS } from "../data/subjectCatalog";
import {
  filterWorksheetsBySmartContext,
  getSmartLearningContext,
  type SmartLearningContext,
} from "./smartContext";

export interface SubjectHomeData {
  context: SmartLearningContext & {
    selectedClass: string;
  };
  list: OptionWithCount[];
  total: number;
  availableCount: number;
  unavailableCount: number;
}

function getConfiguredSubjects(
  className: string,
  catalog: Readonly<Record<string, readonly string[]>>,
): string[] {
  const target = normalizeClassName(className);
  const entry = Object.entries(catalog).find(
    ([key]) => normalizeClassName(key) === target,
  );
  return entry ? [...entry[1]] : [];
}

/**
 * All observed subjects for THIS class, including older Academic Years and
 * semesters, supplemented by optional verified school catalog entries.
 *
 * Count is ALWAYS from the active learning period, not all-time history.
 * Subjects with zero current resources remain visible and clickable.
 */
export function getSubjectHomeData(
  worksheets: Worksheet[],
  selectedClass: string,
  date: Date = new Date(),
  catalog: Readonly<Record<string, readonly string[]>> = SUBJECT_CATALOG_BY_CLASS,
  observedAllTimeSubjects?: readonly string[],
): SubjectHomeData {
  const className = String(selectedClass ?? "").trim();
  const smartContext = getSmartLearningContext(date);
  const context = { ...smartContext, selectedClass: className };

  if (!className) {
    return { context, list: [], total: 0, availableCount: 0, unavailableCount: 0 };
  }

  const currentWorksheets = filterWorksheetsBySmartContext(
    worksheets,
    context,
  );
  const current = getSubjectCounts(currentWorksheets, className);
  const historic = getSubjectCounts(worksheets, className);

  const byKey = new Map<string, OptionWithCount>();
  const add = (name: string, count: number, currentPeriod: boolean) => {
    const displayName = normalizeSubject(name);
    const key = displayName.toLocaleLowerCase("id-ID");
    if (!key) return;
    const previous = byKey.get(key);
    if (!previous) {
      byKey.set(key, { name: displayName, count });
    } else if (currentPeriod) {
      // Prefer the current-period capitalization and resource count.
      byKey.set(key, { name: displayName, count });
    }
  };

  historic.list.forEach(({ name }) => add(name, 0, false));
  observedAllTimeSubjects?.forEach((name) => add(name, 0, false));
  getConfiguredSubjects(className, catalog).forEach((name) => add(name, 0, false));
  current.list.forEach(({ name, count }) => add(name, count, true));

  const list = [...byKey.values()].sort((a, b) =>
    a.name.localeCompare(b.name, "id", { numeric: true }),
  );
  const availableCount = list.filter((item) => item.count > 0).length;

  return {
    context,
    list,
    total: current.total,
    availableCount,
    unavailableCount: list.length - availableCount,
  };
}
