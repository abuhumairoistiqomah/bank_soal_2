import React from "react";
import { ArrowLeft, BookOpen } from "lucide-react";

interface SubjectReturnShortcutProps {
  selectedClass: string;
  onReturn: () => void;
}

/**
 * Consistent bottom-of-results navigation, shown on every resource page,
 * including empty subjects and zero-result searches.
 */
export default function SubjectReturnShortcut({
  selectedClass,
  onReturn,
}: SubjectReturnShortcutProps) {
  return (
    <section
      id="resource-bottom-navigation"
      aria-label="Navigasi kembali ke mata pelajaran"
      className="rounded-2xl border border-blue-100 bg-blue-50/60 px-4 py-5 text-center sm:px-6"
    >
      <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-white text-blue-700 ring-1 ring-blue-100">
        <BookOpen className="h-5 w-5" aria-hidden="true" />
      </div>
      <p className="text-sm font-black text-slate-900">
        Mau membuka mata pelajaran lainnya?
      </p>
      <p className="mx-auto mt-1 max-w-lg text-xs font-medium leading-relaxed text-slate-600">
        Kembali ke daftar mata pelajaran kelas {selectedClass}. Pilihan kelas anak tetap tersimpan.
      </p>
      <button
        id="btn-return-subject-home-bottom"
        type="button"
        onClick={onReturn}
        className="mt-4 inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-black text-white shadow-sm transition-colors hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 sm:w-auto"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Kembali ke Daftar Mata Pelajaran
      </button>
    </section>
  );
}
