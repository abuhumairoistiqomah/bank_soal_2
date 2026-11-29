/**
 * V3.7.2k — identify resources related to school exam preparation.
 *
 * Exam context takes visual precedence over the action/study purpose.  Do not
 * infer an activity from the exam name: a module may be studied while a
 * worksheet for the very same assessment is worked on.
 *
 * Scan only existing resource metadata; never change the MASTER schema.
 */
export type ExamPreparationInput = {
  type?: unknown;
  taskName?: unknown;
  topic?: unknown;
  chapter?: unknown;
};

// Whole tokens only: no STS inside ASTS, SAT inside Saturday, or SAS in Sasaran.
// Also supports Try Out/Try-out/Tryout, standalone Test/Tests, and Pretest/Posttest.
// Do not match "contest", "testing", "testimony", "Saturday" or "Sasaran".
const EXAM_TERMS = /(?:^|[^a-z0-9])(?:asts|asas|asat|sts|sas|sat|try\s*outs?|(?:pre|post)\s*tests?|tests?)(?=$|[^a-z0-9])/i;

function normalizeExamText(value: unknown): string {
  if (typeof value !== "string") return "";
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[._/\-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Exam codes, Try Out variants, and complete Test/Tests tokens are handled
 * with the same precedence. Matching is case-insensitive.
 */
export function isExamPreparationResource(input: ExamPreparationInput): boolean {
  return [input.taskName, input.topic, input.chapter, input.type]
    .some((value) => EXAM_TERMS.test(normalizeExamText(value)));
}
