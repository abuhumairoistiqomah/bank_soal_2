import React from "react";
import { Worksheet } from "../types";
import { classifyResourcePurpose } from "../utils/resourcePurpose";
import { isExamPreparationResource } from "../utils/examPreparation";
import {
  normalizeSubject,
  normalizeChapter,
  normalizeTopic,
  normalizeTaskName,
  normalizeType,
  normalizeCompare,
  normalizeAcademicYear,
  getTargetClasses,
} from "../utils/resourceFilters";
import {
  ExternalLink,
  FileText,
  Gamepad,
  Sparkles,
  Library,
  FolderOpen,
  GraduationCap,
  UserRound,
  CalendarRange,
  Hash,
  ClipboardCheck,
  BookOpen,
} from "lucide-react";

interface ResourceCardProps {
  worksheet: Worksheet;
  selectedClass?: string;
  key?: React.Key;
}

// All three views (subject, history, and free search) share this component.
// Use static Tailwind classes so the AI Studio/Vite build can find them.
const cardPurposeStyle = {
  action: {
    card: "border-emerald-300 bg-emerald-50/85 hover:border-emerald-500 hover:shadow-emerald-100/75",
    divider: "border-emerald-200/90",
    title: "group-hover:text-emerald-800",
    badge: "border-emerald-300 bg-emerald-100 text-emerald-900",
    badgeIcon: "text-emerald-800",
    button: "bg-emerald-700 hover:bg-emerald-800 shadow-emerald-100 focus-visible:ring-emerald-700",
    buttonIcon: "text-emerald-100",
    buttonText: "Kerjakan",
  },
  study: {
    card: "border-amber-200 bg-[#FFF7E8] hover:border-amber-400 hover:shadow-amber-100/75",
    divider: "border-amber-200/80",
    title: "group-hover:text-amber-900",
    badge: "border-amber-300 bg-amber-100 text-amber-950",
    badgeIcon: "text-amber-800",
    button: "bg-amber-800 hover:bg-amber-900 shadow-amber-100 focus-visible:ring-amber-800",
    buttonIcon: "text-amber-100",
    buttonText: "Pelajari",
  },
  unspecified: {
    card: "border-slate-200/90 bg-white hover:border-blue-400 hover:shadow-blue-50/50",
    divider: "border-slate-100",
    title: "group-hover:text-blue-600",
    badge: "",
    badgeIcon: "",
    button: "bg-blue-600 hover:bg-blue-700 shadow-blue-100 focus-visible:ring-blue-600",
    buttonIcon: "text-blue-200",
    buttonText: "Buka",
  },
} as const;

// Exam preparation is a *context*, not an instruction. Preserve the existing
// action/study label as a secondary badge on lavender exam cards.
const examCardStyle = {
  card: "border-violet-300 bg-[#F1ECFF] hover:border-violet-400 hover:shadow-violet-100/75",
  divider: "border-violet-200/90",
  title: "group-hover:text-violet-900",
  badge: "border-violet-300 bg-violet-100 text-violet-900",
  badgeIcon: "text-violet-800",
  button: "bg-violet-700 hover:bg-violet-800 shadow-violet-100 focus-visible:ring-violet-700",
  buttonIcon: "text-violet-100",
  buttonText: "Buka",
} as const;

const examSecondaryBadge = {
  action: "border-emerald-300 bg-emerald-100 text-emerald-900",
  study: "border-amber-300 bg-amber-100 text-amber-950",
} as const;

export function renderFormatBadge(typeString: string) {
  const normCompare = normalizeCompare(typeString);
  const isQuiz = normCompare.includes("quiz") || normCompare.includes("quizizz") || normCompare.includes("kuis");
  const isPdf = normCompare.includes("pdf") || normCompare.includes("document") || normCompare.includes("dokumen");
  const isLearningMaterial = normCompare.includes("learning material") || normCompare.includes("materi") || normCompare.includes("slides") || normCompare.includes("presentation");

  if (isQuiz) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-lg bg-blue-50 border border-blue-200/80 px-2.5 py-1 text-xs font-extrabold text-blue-700 shadow-3xs tracking-tight">
        <Gamepad className="h-3.5 w-3.5 text-blue-600 shrink-0" />
        Quiz Digital
      </span>
    );
  } else if (isPdf) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 border border-slate-200 px-2.5 py-1 text-xs font-extrabold text-slate-700 shadow-3xs tracking-tight">
        <FileText className="h-3.5 w-3.5 text-slate-600 shrink-0" />
        PDF
      </span>
    );
  } else if (isLearningMaterial) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-lg bg-amber-50 border border-amber-200/80 px-2.5 py-1 text-xs font-extrabold text-amber-700 shadow-3xs tracking-tight">
        <Sparkles className="h-3.5 w-3.5 text-amber-600 shrink-0" />
        Materi
      </span>
    );
  } else {
    const rawType = normalizeType(typeString);
    return (
      <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 border border-slate-200 px-2.5 py-1 text-xs font-extrabold text-slate-700 shadow-3xs tracking-tight">
        <FileText className="h-3.5 w-3.5 text-slate-500 shrink-0" />
        {rawType || "File"}
      </span>
    );
  }
}

export default function ResourceCard({ worksheet, selectedClass }: ResourceCardProps) {
  const displaySubject = normalizeSubject(worksheet.subject) || "General Subject";
  const displayChapter = normalizeChapter(worksheet.chapter);
  const displayTopic = normalizeTopic(worksheet.topic);
  const displayAcademicYear = normalizeAcademicYear(worksheet.academicYear);
  const explicitTaskName = normalizeTaskName(worksheet.taskName);
  const displayTaskName = explicitTaskName || displayTopic || "Resource";
  const showTopicMetadata = Boolean(explicitTaskName) && Boolean(displayTopic) && normalizeCompare(explicitTaskName) !== normalizeCompare(displayTopic);
  const targetClasses = getTargetClasses(worksheet.grade);
  const visibleClasses =
    selectedClass && selectedClass !== "All"
      ? [selectedClass]
      : targetClasses;
  const resourcePurpose = classifyResourcePurpose({
    type: worksheet.type,
    taskName: worksheet.taskName,
    topic: worksheet.topic,
  });
  const isExamPreparation = isExamPreparationResource({
    type: worksheet.type,
    taskName: worksheet.taskName,
    topic: worksheet.topic,
    chapter: worksheet.chapter,
  });
  const styles = isExamPreparation ? examCardStyle : cardPurposeStyle[resourcePurpose];
  const actionText = isExamPreparation
    ? (resourcePurpose === "action" ? "Kerjakan" : resourcePurpose === "study" ? "Pelajari" : "Buka")
    : styles.buttonText;

  return (
    <div
      id={`worksheet-card-${worksheet.id}`}
      className={`group relative flex flex-col justify-between rounded-2xl border p-5 transition-all hover:shadow-lg ${styles.card}`}
    >
      {/* Top Row: Subject (Left) + Format Type Badge (Right) */}
      <div>
        <div className={`flex items-center justify-between gap-2 border-b pb-3 ${styles.divider}`}>
          <div className="flex items-center gap-1.5">
            <Library className="h-3.5 w-3.5 text-blue-600" />
            <span className="text-xs font-extrabold uppercase tracking-wider text-blue-900">
              {displaySubject}
            </span>
          </div>

          <div>
            {renderFormatBadge(worksheet.type)}
          </div>
        </div>

        {/* Exam context overrides the card color without losing its purpose. */}
        {isExamPreparation && (
          <div className="pt-3">
            <span className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wide ${styles.badge}`}>
              <GraduationCap className={`h-3.5 w-3.5 shrink-0 ${styles.badgeIcon}`} aria-hidden="true" />
              Persiapan Ujian
            </span>
          </div>
        )}
        {/* Purpose label is explicit; never mislabel a format-only PDF as homework. */}
        {resourcePurpose !== "unspecified" && (
          <div className={isExamPreparation ? "pt-2" : "pt-3"}>
            <span className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wide ${
              isExamPreparation ? examSecondaryBadge[resourcePurpose] : styles.badge
            }`}>
              {resourcePurpose === "action" ? (
                <ClipboardCheck className={`h-3.5 w-3.5 shrink-0 ${isExamPreparation ? "text-emerald-800" : styles.badgeIcon}`} aria-hidden="true" />
              ) : (
                <BookOpen className={`h-3.5 w-3.5 shrink-0 ${isExamPreparation ? "text-amber-800" : styles.badgeIcon}`} aria-hidden="true" />
              )}
              {resourcePurpose === "action" ? "Untuk Dikerjakan" : "Untuk Dipelajari"}
            </span>
          </div>
        )}

        {/* TASK NAME — dominant individual resource title. Legacy rows fall back to Topic. */}
        <div className="pt-3 pb-2.5">
          <h4 className={`font-display text-base sm:text-lg font-black tracking-tight text-slate-900 transition-colors leading-snug ${styles.title}`}>
            {displayTaskName}
          </h4>
        </div>

        {/* CHAPTER, TOPIC & CLASS METADATA */}
        <div className="space-y-1.5 text-xs text-slate-600">
          {displayChapter && (
            <div className="flex items-start gap-1.5 text-slate-600 font-medium">
              <FolderOpen className="h-3.5 w-3.5 text-slate-400 shrink-0 mt-0.5" />
              <span className="line-clamp-1">{displayChapter}</span>
            </div>
          )}

          {showTopicMetadata && (
            <div className="pl-5 text-[11px] leading-snug text-slate-500">
              <span className="font-semibold text-slate-400">Topik:</span>{" "}
              <span className="font-medium">{displayTopic}</span>
            </div>
          )}

          <div className="flex items-center flex-wrap gap-1.5 font-bold text-slate-700">
            <GraduationCap className="h-3.5 w-3.5 text-blue-600 shrink-0" />
            <span className="text-slate-500 font-semibold">Kelas:</span>
            {visibleClasses.length > 0 ? (
              visibleClasses.map((cls, idx) => (
                <span
                  key={cls}
                  className="inline-flex items-center text-xs font-bold text-slate-800"
                >
                  {cls}
                  {idx < visibleClasses.length - 1 && (
                    <span className="mx-1 text-blue-400 font-extrabold">·</span>
                  )}
                </span>
              ))
            ) : (
              <span>{worksheet.grade || "1 Inter"}</span>
            )}
          </div>

          {displayAcademicYear && (
            <div className="flex items-center gap-1.5 text-[11px] text-slate-500 font-medium">
              <CalendarRange className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              <span>
                Tahun Ajaran:{" "}
                <span className="font-bold text-slate-600">
                  {displayAcademicYear}
                </span>
              </span>
            </div>
          )}

          {(() => {
            const rawWorksheet = worksheet as Worksheet & Record<string, unknown>;
            const uploader = String(
              worksheet.uploader ??
              rawWorksheet.Uploader ??
              rawWorksheet.teacher ??
              rawWorksheet.Teacher ??
              rawWorksheet.contributor ??
              rawWorksheet.Contributor ??
              ""
            ).trim();

            if (!uploader) return null;

            return (
              <div className="flex items-center gap-1.5 text-[11px] text-slate-500 font-medium">
                <UserRound className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                <span>
                  Diunggah oleh:{" "}
                  <span className="font-bold text-slate-600">
                    {uploader}
                  </span>
                </span>
              </div>
            );
          })()}
        </div>
      </div>

      {/* BOTTOM ROW: ID (Subtle secondary) + Direct Open Action Button */}
      <div className={`flex items-center justify-between gap-3 border-t pt-4 mt-3 ${styles.divider}`}>
        <div className="flex items-center gap-1 text-[11px] font-mono font-medium text-slate-400">
          <Hash className="h-3 w-3 text-slate-300" />
          <span>ID: {worksheet.id}</span>
        </div>

        <a
          href={worksheet.link}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Buka ${displayTaskName}`}
          className={`inline-flex items-center gap-1.5 min-h-[40px] rounded-xl px-4 py-2 text-xs font-extrabold text-white transition-all shadow-xs active:scale-97 cursor-pointer focus-visible:ring-2 focus-visible:outline-none ${styles.button}`}
        >
          <span>{actionText}</span>
          <ExternalLink className={`h-3.5 w-3.5 ${styles.buttonIcon}`} />
        </a>
      </div>
    </div>
  );
}