import React from "react";
import { ArrowUpRight, LockKeyhole, UploadCloud } from "lucide-react";

interface TeacherSubmissionShortcutProps {
  onOpen: () => void;
}

/** A secondary entry point, deliberately placed below the parent journey. */
export default function TeacherSubmissionShortcut({ onOpen }: TeacherSubmissionShortcutProps) {
  return (
    <section
      id="teacher-submission-entry"
      aria-label="Akses Portal Guru"
      className="rounded-2xl border border-slate-200 bg-gradient-to-r from-slate-100 to-white px-4 py-4 shadow-xs sm:px-6 sm:py-5"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-200 text-slate-700">
            <UploadCloud className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-black uppercase tracking-widest text-slate-500">Khusus Guru · Submission</p>
            <h2 className="mt-1 text-sm font-black text-slate-900 sm:text-base">Portal Pengumpulan Materi Guru</h2>
            <p className="mt-1 text-xs font-medium leading-relaxed text-slate-600">
              Kirim worksheet, bahan ajar, atau tautan pembelajaran. Akses menggunakan PIN sekolah.
            </p>
          </div>
        </div>
        <button
          id="btn-open-teacher-submission"
          type="button"
          onClick={onOpen}
          className="inline-flex min-h-[46px] shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-slate-800 px-4 py-2.5 text-xs font-black text-white transition-colors hover:bg-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-700 focus-visible:ring-offset-2"
        >
          <LockKeyhole className="h-4 w-4" aria-hidden="true" />
          Masuk Portal Guru
          <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
