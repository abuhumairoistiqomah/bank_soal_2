/**
 * V3.6.2 lightweight metadata for parents: no worksheet links or individual rows.
 * Counts in classCounts are membership counts (shared-grade rows appear in both
 * relevant classes); totalResources always counts physical MASTER rows once.
 */
import type { Worksheet } from "../types.js";
import { getTargetClasses } from "./classTargets.js";
import { normalizeAcademicYear, normalizeSubject, normalizeChapter, normalizeTopic } from "./resourceFilters.js";

export interface ResourceMetadata {
  version: 1;
  totalResources: number;
  totalClasses: number;
  totalSubjects: number;
  totalChapters: number;
  totalTopics: number;
  classCounts: Record<string, number>;
  subjectsByClass: Record<string, string[]>;
  /** Valid years with at least one physical MASTER row, latest first. */
  academicYears: string[];
}

export function buildResourceMetadata(rows: readonly Pick<Worksheet, "grade" | "subject" | "chapter" | "topic" | "academicYear">[]): ResourceMetadata {
  const classCounts: Record<string, number> = {};
  const subjectsByClass = new Map<string, Map<string, string>>();
  const subjects = new Set<string>();
  const chapters = new Set<string>();
  const topics = new Set<string>();
  const academicYears = new Set<string>();

  for (const row of rows) {
    const subject = normalizeSubject(row.subject);
    if (subject) subjects.add(subject.toLocaleLowerCase("id-ID"));
    const chapter = normalizeChapter(row.chapter);
    if (chapter) chapters.add(chapter.toLocaleLowerCase("id-ID"));
    const topic = normalizeTopic(row.topic);
    if (topic) topics.add(topic.toLocaleLowerCase("id-ID"));
    const year = normalizeAcademicYear(row.academicYear);
    if (year && Number(year.slice(5)) === Number(year.slice(0, 4)) + 1) academicYears.add(year);

    for (const className of getTargetClasses(row.grade)) {
      classCounts[className] = (classCounts[className] || 0) + 1;
      if (!subjectsByClass.has(className)) subjectsByClass.set(className, new Map());
      if (subject) subjectsByClass.get(className)!.set(subject.toLocaleLowerCase("id-ID"), subject);
    }
  }
  return {
    version: 1,
    totalResources: rows.length,
    totalClasses: Object.keys(classCounts).filter(key => classCounts[key] > 0).length,
    totalSubjects: subjects.size,
    totalChapters: chapters.size,
    totalTopics: topics.size,
    classCounts,
    subjectsByClass: Object.fromEntries(Array.from(subjectsByClass, ([key, values]) =>
      [key, Array.from(values.values()).sort((a,b) => a.localeCompare(b,"id",{numeric:true}))])),
    academicYears: Array.from(academicYears).sort((a,b) => b.localeCompare(a)),
  };
}

export function subjectsForClass(metadata: ResourceMetadata | null | undefined, selectedClass: string): string[] {
  if (!metadata) return [];
  const requested = String(selectedClass || "").trim().toLocaleLowerCase("id-ID");
  if (!requested || requested === "all") {
    return Array.from(new Set(Object.values(metadata.subjectsByClass).flat())).sort((a,b) => a.localeCompare(b,"id",{numeric:true}));
  }
  const match = Object.entries(metadata.subjectsByClass).find(([key]) => key.toLocaleLowerCase("id-ID") === requested);
  return match?.[1] ?? [];
}
