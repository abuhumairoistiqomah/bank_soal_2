/**
 * V3.7.2c — parent-friendly resource intent.
 *
 * MASTER.Type is dynamic. Do not equate a file format (PDF/DOC/URL) with
 * a pedagogical instruction. Explicit intent in Type takes priority; when
 * Type only names a file format, consult the resource title and then topic.
 * Unknown intent stays neutral rather than misleading families.
 */
export type ResourcePurpose = "action" | "study" | "unspecified";

type ResourcePurposeInput = {
  type?: unknown;
  taskName?: unknown;
  topic?: unknown;
};

const ACTION_TERMS = /(?:^|\b)(?:worksheets?|work\s*sheets?|lembar\s*kerja|lkpd|quiz(?:izz|zes)?|kuis|latihan|exercise(?:s)?|practice|assignment(?:s)?|homework|tugas|soal|bank\s*soal|assessment(?:s)?|penilaian|ulangan|ujian|tes|test|evaluasi)(?=$|\b)/i;
const STUDY_TERMS = /(?:^|\b)(?:learning\s*materials?|study\s*materials?|bahan\s*(?:ajar|belajar|bacaan)|materi|modul(?:e)?s?|pptx?|power\s*point|powerpoint|slide(?:s)?|presentasi|presentation(?:s)?|handout(?:s)?|rangkuman|ringkasan|e\s*books?|textbooks?|buku|video|lecture(?:s)?|bacaan|reading|lesson\s*notes?)(?=$|\b)/i;

function normalizeLabel(input: unknown): string {
  return String(input ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[_./-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function recognize(text: string): ResourcePurpose {
  if (ACTION_TERMS.test(text)) return "action";
  if (STUDY_TERMS.test(text)) return "study";
  return "unspecified";
}

export function classifyResourcePurpose({ type, taskName, topic }: ResourcePurposeInput): ResourcePurpose {
  const typePurpose = recognize(normalizeLabel(type));
  if (typePurpose !== "unspecified") return typePurpose;

  const titlePurpose = recognize(normalizeLabel(taskName));
  if (titlePurpose !== "unspecified") return titlePurpose;

  return recognize(normalizeLabel(topic));
}
