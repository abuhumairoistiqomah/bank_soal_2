/**
 * NEO ILMA V3.6.1 — OPTIONAL CONTEXTUAL API CONTRACT.
 *
 * GET /api/worksheets          -> legacy full dataset (unchanged)
 * GET /api/worksheets?class=5%20Inter&year=2026-2027&semester=1
 *                              -> matching resources only
 *
 * This stage scopes the proxy's JSON response; it does NOT reduce the data
 * downloaded from Google Apps Script. Upstream filtering comes in V3.6.2.
 */

export interface ContextualResource {
  grade?: unknown;
  targetClasses?: unknown;
  academicYear?: unknown;
  semester?: unknown;
}

export interface ContextualFilters {
  className: string | null;
  academicYear: string | null;
  semester: "1" | "2" | null;
}

export type ParsedContext =
  | { ok: true; active: boolean; filters: ContextualFilters }
  | { ok: false; error: string };

function text(value: unknown): string {
  return String(value ?? "").trim();
}

function parseClass(input: string): string | null {
  const match = input.replace(/\s+/g, " ").match(/^(\d{1,2})[\s_-]+(inter|mq|ae)$/i);
  if (!match) return null;
  const grade = Number(match[1]);
  const program = match[2].toLowerCase();
  const allowed = program === "inter" ? grade >= 1 && grade <= 6
    : program === "ae" ? grade >= 7 && grade <= 12
    : grade >= 1 && grade <= 12;
  if (!allowed) return null;
  return `${grade} ${program === "inter" ? "Inter" : program.toUpperCase()}`;
}

function parseYear(input: string): boolean {
  const match = input.match(/^(\d{4})-(\d{4})$/);
  return !!match && Number(match[2]) === Number(match[1]) + 1;
}

/** Blank and All both mean UNFILTERED, not "only general". */
export function parseContextualFilters(params: URLSearchParams): ParsedContext {
  const classValues = params.getAll("class");
  const yearValues = [...params.getAll("year"), ...params.getAll("academicYear")];
  const semesterValues = params.getAll("semester");

  if (classValues.length > 1 || yearValues.length > 1 || semesterValues.length > 1) {
    return { ok: false, error: "Duplicate context parameters are not supported." };
  }

  const rawClass = text(classValues[0]);
  const rawYear = text(yearValues[0]);
  const rawSemester = text(semesterValues[0]);

  const className = !rawClass || rawClass.toLowerCase() === "all"
    ? null : parseClass(rawClass);
  if (rawClass && rawClass.toLowerCase() !== "all" && !className) {
    return { ok: false, error: "Invalid class. Use e.g. '5 Inter', '7 AE', or '7 MQ'." };
  }

  const academicYear = !rawYear || rawYear.toLowerCase() === "all" ? null : rawYear;
  if (academicYear && !parseYear(academicYear)) {
    return { ok: false, error: "Invalid year. Use consecutive YYYY-YYYY, e.g. 2026-2027." };
  }

  let semester: "1" | "2" | null = null;
  if (rawSemester && rawSemester.toLowerCase() !== "all") {
    if (rawSemester === "1" || rawSemester === "2") {
      semester = rawSemester;
    } else {
      return { ok: false, error: "Invalid semester. Use 1, 2, or All." };
    }
  }

  const filters = { className, academicYear, semester };
  return { ok: true, filters, active: !!(className || academicYear || semester) };
}

function targetClassNames(rawGrade: unknown, targets: unknown): string[] {
  const fromGrade = text(rawGrade).split(/\s*[-–—,/&;]\s*|\s+dan\s+|\s+and\s+/i);
  const fromTargets = Array.isArray(targets) ? targets : [];
  return [...fromGrade, ...fromTargets].map((value) => text(value).replace(/\s+/g, " "))
    .filter(Boolean);
}

function isInClass(resource: ContextualResource, className: string): boolean {
  const requested = className.toLowerCase();
  return targetClassNames(resource.grade, resource.targetClasses).some((value) =>
    value.toLowerCase() === requested,
  );
}

/** Preserve blank Semester as universal; invalid Semester is never universal. */
function classifySemester(raw: unknown): "1" | "2" | "general" | "invalid" {
  const value = text(raw).toLowerCase();
  if (!value) return "general";
  if (["1", "semester 1", "semester1", "sem 1", "sem1", "ganjil", "odd"].includes(value)) return "1";
  if (["2", "semester 2", "semester2", "sem 2", "sem2", "genap", "even"].includes(value)) return "2";
  return "invalid";
}

export function filterResourcesByContext<T extends ContextualResource>(
  resources: T[],
  context: ContextualFilters,
): T[] {
  if (!context.className && !context.academicYear && !context.semester) {
    return resources; // strict backwards compatibility
  }
  return resources.filter((resource) => {
    if (context.className && !isInClass(resource, context.className)) return false;
    if (context.academicYear && text(resource.academicYear).toLowerCase() !== context.academicYear.toLowerCase()) return false;
    if (context.semester) {
      const resourceSemester = classifySemester(resource.semester);
      if (resourceSemester !== "general" && resourceSemester !== context.semester) return false;
    }
    return true;
  });
}

export function responseContext(
  filters: ContextualFilters,
  matchedCount: number,
  sourceCount: number,
) {
  return {
    class: filters.className,
    year: filters.academicYear,
    semester: filters.semester,
    matchedCount,
    sourceCount,
    /** V3.6.1: upstream still sends the full collection to the proxy. */
    upstreamFiltered: false,
  };
}
