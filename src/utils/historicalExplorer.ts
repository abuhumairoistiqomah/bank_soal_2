/**
 * V3.5.2 Historical Learning Journey.
 * This module is deliberately browser-independent so links and filtering can
 * be tested without touching localStorage or the active family classroom.
 */
import type { Worksheet } from "../types";
import { ALL_SCHOOL_CLASSES } from "./classConfig";
import { normalizeSingleClass } from "./classConfig";
import {
  filterAndSearchWorksheets,
  getAcademicYearCounts,
  getSubjectCounts,
  normalizeAcademicYear,
  normalizeCompare,
  sortWorksheetsByMode,
  type ResourceSortMode,
} from "./resourceFilters";
import { classifySemester, getSmartLearningContext } from "./smartContext";

export const HISTORICAL_MODE = "history";
export const HISTORICAL_PAGE_SIZE = 24;
export type HistoricalSemester = "All" | "1" | "2";

export interface HistoricalFilters {
  academicYear: string;
  selectedClass: string;
  subject: string;
  semester: HistoricalSemester;
  chapter: string;
  topic: string;
  type: string;
  query: string;
  sort: ResourceSortMode;
}

export function isHistoricalMode(search: string): boolean {
  return new URLSearchParams(search).get("mode") === HISTORICAL_MODE;
}

/** A school year is a canonical contiguous pair, not just two 4-digit strings. */
export function isValidAcademicYear(year: unknown): year is string {
  const text = String(year ?? "").trim();
  if (!/^\d{4}-\d{4}$/.test(text)) return false;
  const start = Number(text.slice(0, 4));
  return Number(text.slice(5)) === start + 1;
}

export function previousAcademicYear(currentYear: string): string {
  if (!isValidAcademicYear(currentYear)) {
    return previousAcademicYear(getSmartLearningContext().academicYear);
  }
  const start = Number(currentYear.slice(0, 4)) - 1;
  return `${start}-${start + 1}`;
}

/** Only show school years older than the current one. */
export function getHistoricalAcademicYears(
  worksheets: Worksheet[],
  currentYear: string = getSmartLearningContext().academicYear,
  requestedYear?: string,
): string[] {
  const previousYear = previousAcademicYear(currentYear);
  const found = getAcademicYearCounts(worksheets).list
    .map(({ name }) => name)
    .filter((year) => isValidAcademicYear(year) && year < currentYear);
  const options = [previousYear, ...found];
  if (isValidAcademicYear(requestedYear) && requestedYear < currentYear) {
    options.push(requestedYear);
  }
  return Array.from(new Set(options)).sort((a, b) => b.localeCompare(a));
}

export function normalizeHistoricalClass(value: unknown): string {
  const candidate = normalizeSingleClass(String(value ?? "").trim());
  return (ALL_SCHOOL_CLASSES as readonly string[]).includes(candidate)
    ? candidate
    : "All";
}

const SORT_MODES: readonly ResourceSortMode[] = [
  "newest", "oldest", "title", "hierarchy",
];

/** Parse only the history page's own URL; never read/write family preferences. */
export function parseHistoricalFilters(
  search: string,
  currentYear: string = getSmartLearningContext().academicYear,
): HistoricalFilters {
  const params = new URLSearchParams(search);
  const requestedYear = params.get("year");
  const academicYear =
    isValidAcademicYear(requestedYear) && requestedYear < currentYear
      ? requestedYear
      : previousAcademicYear(currentYear);
  const requestedSemester = params.get("semester");
  const semester: HistoricalSemester =
    requestedSemester === "1" || requestedSemester === "2"
      ? requestedSemester
      : "All";
  const requestedSort = params.get("sort") as ResourceSortMode;
  return {
    academicYear,
    selectedClass: normalizeHistoricalClass(params.get("class")),
    subject: params.get("subject")?.trim() || "All",
    semester,
    chapter: params.get("chapter")?.trim() || "All",
    topic: params.get("topic")?.trim() || "All",
    type: params.get("type")?.trim() || "All",
    query: params.get("q") || "",
    sort: SORT_MODES.includes(requestedSort) ? requestedSort : "newest",
  };
}

export function buildHistoricalUrl(
  pathname: string,
  currentClass: string,
  currentSubject: string,
  currentYear: string = getSmartLearningContext().academicYear,
): string {
  const params = new URLSearchParams();
  params.set("mode", HISTORICAL_MODE);
  const normalizedClass = normalizeHistoricalClass(currentClass);
  if (normalizedClass !== "All") params.set("class", normalizedClass);
  if (currentSubject && currentSubject !== "All") params.set("subject", currentSubject.trim());
  params.set("year", previousAcademicYear(currentYear));
  params.set("semester", "All");
  return `${pathname || "/"}?${params.toString()}`;
}

export function serializeHistoricalFilters(
  pathname: string,
  filters: HistoricalFilters,
): string {
  const params = new URLSearchParams();
  params.set("mode", HISTORICAL_MODE);
  if (filters.selectedClass !== "All") params.set("class", filters.selectedClass);
  if (filters.subject !== "All") params.set("subject", filters.subject);
  params.set("year", filters.academicYear);
  if (filters.semester !== "All") params.set("semester", filters.semester);
  if (filters.chapter !== "All") params.set("chapter", filters.chapter);
  if (filters.topic !== "All") params.set("topic", filters.topic);
  if (filters.type !== "All") params.set("type", filters.type);
  if (filters.query.trim()) params.set("q", filters.query.trim());
  if (filters.sort !== "newest") params.set("sort", filters.sort);
  return `${pathname || "/"}?${params.toString()}`;
}

/**
 * Historical search always requires an older school year. Missing/invalid
 * Semester records are not silently treated as general learning material.
 */
export function filterHistoricalResources(
  worksheets: Worksheet[],
  filters: HistoricalFilters,
  currentYear: string = getSmartLearningContext().academicYear,
): Worksheet[] {
  if (!isValidAcademicYear(filters.academicYear) || filters.academicYear >= currentYear) {
    return [];
  }
  const validData = worksheets.filter((row) =>
    classifySemester(row.semester) !== "invalid" &&
    normalizeAcademicYear(row.academicYear) === filters.academicYear,
  );
  return sortWorksheetsByMode(
    filterAndSearchWorksheets(validData, {
      selectedAcademicYear: filters.academicYear,
      selectedSemester: filters.semester,
      selectedClass: filters.selectedClass,
      selectedSubject: filters.subject,
      selectedChapter: filters.chapter,
      selectedTopic: filters.topic,
      selectedType: filters.type,
      searchQuery: filters.query,
    }),
    filters.sort,
    filters.selectedClass,
  );
}

/** Subjects are drawn from actual older-year records, not the current period. */
export function getHistoricalSubjectNames(
  worksheets: Worksheet[],
  selectedClass: string,
  currentYear: string = getSmartLearningContext().academicYear,
  selectedSubject: string = "All",
): string[] {
  const oldRows = worksheets.filter((row) =>
    isValidAcademicYear(row.academicYear) &&
    String(row.academicYear).trim() < currentYear,
  );
  const list = getSubjectCounts(oldRows, selectedClass).list.map((item) => item.name);
  if (selectedSubject !== "All" &&
      !list.some((name) => normalizeCompare(name) === normalizeCompare(selectedSubject))) {
    list.push(selectedSubject);
  }
  return list.sort((a, b) => a.localeCompare(b, "id", { numeric: true }));
}
