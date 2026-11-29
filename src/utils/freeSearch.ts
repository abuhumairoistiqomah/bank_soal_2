/**
 * V3.5.4 — Pencarian Bebas is a completely separate URL mode.
 * Never read or write the family's active class from this module.
 */
import type { Worksheet } from "../types";
import { ALL_SCHOOL_CLASSES, normalizeSingleClass } from "./classConfig";
import { filterAndSearchWorksheets, sortWorksheetsByMode, type ResourceSortMode } from "./resourceFilters";
import { classifySemester } from "./smartContext";

export const FREE_SEARCH_MODE = "free";
export const FREE_SEARCH_PAGE_SIZE = 24;
export type FreeSearchSemester = "All" | "1" | "2";

export interface FreeSearchFilters {
  academicYear: string;
  selectedClass: string;
  subject: string;
  semester: FreeSearchSemester;
  chapter: string;
  topic: string;
  type: string;
  query: string;
  sort: ResourceSortMode;
}

const SORT_MODES: readonly ResourceSortMode[] = ["newest", "oldest", "title", "hierarchy"];

export function isFreeSearchMode(search: string): boolean {
  return new URLSearchParams(search).get("mode") === FREE_SEARCH_MODE;
}

export function buildFreeSearchUrl(pathname: string): string {
  return `${pathname || "/"}?mode=${FREE_SEARCH_MODE}`;
}

function normalizeFreeClass(value: unknown): string {
  if (!value || value === "All") return "All";
  const normalized = normalizeSingleClass(String(value));
  return (ALL_SCHOOL_CLASSES as readonly string[]).includes(normalized) ? normalized : "All";
}

export function parseFreeSearchFilters(search: string): FreeSearchFilters {
  const params = new URLSearchParams(search);
  const year = params.get("year")?.trim() || "All";
  const semester = params.get("semester");
  const sort = params.get("sort") as ResourceSortMode;
  return {
    academicYear: /^\d{4}-\d{4}$/.test(year) ? year : "All",
    selectedClass: normalizeFreeClass(params.get("class")),
    subject: params.get("subject")?.trim() || "All",
    semester: semester === "1" || semester === "2" ? semester : "All",
    chapter: params.get("chapter")?.trim() || "All",
    topic: params.get("topic")?.trim() || "All",
    type: params.get("type")?.trim() || "All",
    query: params.get("q") || "",
    sort: SORT_MODES.includes(sort) ? sort : "newest",
  };
}

export function serializeFreeSearchFilters(pathname: string, filters: FreeSearchFilters): string {
  const params = new URLSearchParams({ mode: FREE_SEARCH_MODE });
  if (filters.academicYear !== "All") params.set("year", filters.academicYear);
  if (filters.selectedClass !== "All") params.set("class", filters.selectedClass);
  if (filters.subject !== "All") params.set("subject", filters.subject);
  if (filters.semester !== "All") params.set("semester", filters.semester);
  if (filters.chapter !== "All") params.set("chapter", filters.chapter);
  if (filters.topic !== "All") params.set("topic", filters.topic);
  if (filters.type !== "All") params.set("type", filters.type);
  if (filters.query.trim()) params.set("q", filters.query.trim());
  if (filters.sort !== "newest") params.set("sort", filters.sort);
  return `${pathname || "/"}?${params.toString()}`;
}

/**
 * All years, classes, and subjects are initially in scope. A selected
 * semester includes general/blank resources, but excludes invalid values.
 */
export function filterFreeSearchResources(
  worksheets: Worksheet[],
  filters: FreeSearchFilters,
): Worksheet[] {
  const validRows = worksheets.filter((row) => classifySemester(row.semester) !== "invalid");
  return sortWorksheetsByMode(
    filterAndSearchWorksheets(validRows, {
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
