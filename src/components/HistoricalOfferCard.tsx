import React from "react";
import { ArrowUpRight, BookOpenText, History } from "lucide-react";
import { buildHistoricalUrl } from "../utils/historicalExplorer";

interface HistoricalOfferCardProps {
  selectedClass: string;
  selectedSubject: string;
  currentAcademicYear: string;
  emptySubject?: boolean;
}

/** Genuine grid cell after the last worksheet; never inserted on page 1 of a multi-page result. */
export default function HistoricalOfferCard({
  selectedClass,
  selectedSubject,
  currentAcademicYear,
  emptySubject = false,
}: HistoricalOfferCardProps) {
  const path = typeof window === "undefined" ? "/" : window.location.pathname;
  const href = buildHistoricalUrl(path, selectedClass, selectedSubject, currentAcademicYear);

  return (
    <a
      id="historical-offer-card"
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Cari materi ${selectedSubject} untuk ${selectedClass} dari tahun ajaran sebelumnya, buka tab baru`}
      className="group flex min-h-[190px] flex-col justify-between rounded-2xl border border-dashed border-indigo-300 bg-gradient-to-br from-indigo-50 via-white to-blue-50 p-5 text-left shadow-xs transition-all hover:-translate-y-0.5 hover:border-indigo-500 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
          {emptySubject ? <BookOpenText className="h-5 w-5" /> : <History className="h-5 w-5" />}
        </div>
        <ArrowUpRight className="h-5 w-5 text-indigo-600 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
      </div>
      <div className="mt-4">
        <h4 className="text-sm font-black text-slate-900 sm:text-base">
          {emptySubject ? "Belum ada materi? Coba tahun lalu" : "Butuh tambahan latihan?"}
        </h4>
        <p className="mt-1 text-xs font-medium leading-relaxed text-slate-600">
          Abu wa Ummu dapat menelusuri materi {selectedSubject} dari tahun ajaran sebelumnya.
        </p>
        <span className="mt-3 inline-flex items-center gap-1.5 text-xs font-black text-indigo-700">
          Cari materi tahun lalu <ArrowUpRight className="h-3.5 w-3.5" />
        </span>
        <p className="mt-1 text-[10px] font-medium text-slate-500">Membuka tab baru · halaman ini tetap aman</p>
      </div>
    </a>
  );
}
