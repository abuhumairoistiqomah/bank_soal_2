import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowDownUp,
  BookOpenText,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Filter,
  GraduationCap,
  History,
  Search,
  X,
} from "lucide-react";
import type { Worksheet } from "../types";
import { ALL_SCHOOL_CLASSES } from "../utils/classConfig";
import {
  filterHistoricalResources,
  getHistoricalAcademicYears,
  getHistoricalSubjectNames,
  HISTORICAL_PAGE_SIZE,
  parseHistoricalFilters,
  serializeHistoricalFilters,
  type HistoricalFilters,
  type HistoricalSemester,
} from "../utils/historicalExplorer";
import {
  getChapterCounts,
  getTopicCounts,
  getTypeCounts,
  filterAndSearchWorksheets,
  type ResourceSortMode,
} from "../utils/resourceFilters";
import { getSmartLearningContext, classifySemester } from "../utils/smartContext";
import ResourceCard from "./ResourceCard";
import MaterialFilterPanel from "./MaterialFilterPanel";
import { subjectsForClass, type ResourceMetadata } from "../utils/resourceMetadata";
import { previousAcademicYear } from "../utils/historicalExplorer";

interface HistoricalExplorerProps {
  worksheets: Worksheet[];
  metadata?: ResourceMetadata | null;
  isLoading?: boolean;
  onPeriodChange?: (period: { className: string; academicYear: string; semester: HistoricalSemester }) => void;
}

const SELECT_CLASS = "All";
const SELECT_SUBJECT = "All";
const SELECT_ALL = "All";

export default function HistoricalExplorer({ worksheets, metadata, isLoading = false, onPeriodChange }: HistoricalExplorerProps) {
  const currentYear = useMemo(() => getSmartLearningContext().academicYear, []);
  const [filters, setFilters] = useState<HistoricalFilters>(() =>
    parseHistoricalFilters(typeof window !== "undefined" ? window.location.search : "", currentYear),
  );
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [page, setPage] = useState(1);

  const yearOptions = useMemo(() => metadata
    ? Array.from(new Set([
        previousAcademicYear(currentYear),
        ...metadata.academicYears.filter((year) => year < currentYear),
        ...(filters.academicYear < currentYear ? [filters.academicYear] : []),
      ])).sort((a,b) => b.localeCompare(a))
    : getHistoricalAcademicYears(worksheets, currentYear, filters.academicYear),
    [worksheets, metadata, currentYear, filters.academicYear],
  );

  const subjectOptions = useMemo(() => metadata
    ? Array.from(new Set([
        ...subjectsForClass(metadata, filters.selectedClass),
        ...(filters.subject !== "All" ? [filters.subject] : []),
      ])).sort((a,b) => a.localeCompare(b,"id",{numeric:true}))
    : getHistoricalSubjectNames(worksheets, filters.selectedClass, currentYear, filters.subject),
    [worksheets, metadata, filters.selectedClass, currentYear, filters.subject],
  );

  // Historical options and results MUST use the same class/year/semester scope.
  const periodRows = useMemo(() => {
    return filterAndSearchWorksheets(
      worksheets.filter((w) => classifySemester(w.semester) !== "invalid"),
      {
        selectedAcademicYear: filters.academicYear,
        selectedSemester: filters.semester,
        selectedClass: filters.selectedClass,
        selectedSubject: filters.subject,
        selectedChapter: SELECT_ALL,
        selectedTopic: SELECT_ALL,
        selectedType: SELECT_ALL,
        searchQuery: "",
      },
    );
  }, [worksheets, filters.academicYear, filters.semester, filters.selectedClass, filters.subject]);

  const chapterData = useMemo(() => getChapterCounts(
    periodRows, SELECT_CLASS, SELECT_SUBJECT,
  ), [periodRows]);

  const topicData = useMemo(() => getTopicCounts(
    periodRows, SELECT_CLASS, SELECT_SUBJECT, filters.chapter,
  ), [periodRows, filters.chapter]);

  const typeData = useMemo(() => getTypeCounts(
    periodRows, SELECT_CLASS, SELECT_SUBJECT, filters.chapter, filters.topic,
  ), [periodRows, filters.chapter, filters.topic]);

  const results = useMemo(() =>
    filterHistoricalResources(worksheets, filters, currentYear),
    [worksheets, filters, currentYear],
  );

  const totalPages = Math.max(1, Math.ceil(results.length / HISTORICAL_PAGE_SIZE));
  const visible = useMemo(() =>
    results.slice((page - 1) * HISTORICAL_PAGE_SIZE, page * HISTORICAL_PAGE_SIZE),
    [results, page],
  );

  // Only the period dimensions trigger a new API request. Changing chapter,
  // subject, keyword, sort, or page stays local to the fetched period.
  useEffect(() => {
    onPeriodChange?.({
      className: filters.selectedClass,
      academicYear: filters.academicYear,
      semester: filters.semester,
    });
  }, [filters.selectedClass, filters.academicYear, filters.semester, onPeriodChange]);

  useEffect(() => setPage(1), [filters]);

  // Only the new browser tab's URL is rewritten. No localStorage/class preferences.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const target = serializeHistoricalFilters(window.location.pathname, filters);
    const current = `${window.location.pathname}${window.location.search}`;
    if (target !== current) window.history.replaceState(null, "", target);
  }, [filters]);

  const patch = (partial: Partial<HistoricalFilters>) =>
    setFilters((prev) => ({ ...prev, ...partial }));

  const resetContentFilters = () => patch({
    chapter: SELECT_ALL,
    topic: SELECT_ALL,
    type: SELECT_ALL,
    query: "",
  });

  const selectClass = (value: string) => patch({
    selectedClass: value,
    subject: SELECT_SUBJECT,
    chapter: SELECT_ALL,
    topic: SELECT_ALL,
    type: SELECT_ALL,
    query: "",
  });

  const selectSubject = (value: string) => patch({
    subject: value,
    chapter: SELECT_ALL,
    topic: SELECT_ALL,
    type: SELECT_ALL,
    query: "",
  });

  const selectYear = (value: string) => patch({
    academicYear: value,
    chapter: SELECT_ALL,
    topic: SELECT_ALL,
    type: SELECT_ALL,
  });

  const selectSemester = (value: HistoricalSemester) => patch({
    semester: value,
    chapter: SELECT_ALL,
    topic: SELECT_ALL,
    type: SELECT_ALL,
  });

  const goToPage = (target: number) => {
    setPage(Math.max(1, Math.min(totalPages, target)));
    document.getElementById("historical-results")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const hasAdvancedFilters =
    filters.chapter !== SELECT_ALL ||
    filters.topic !== SELECT_ALL ||
    filters.type !== SELECT_ALL;

  const inputClasses = "min-h-[46px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-bold text-slate-800 outline-none transition-colors focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 sm:text-sm";

  return (
    <div id="historical-explorer" className="space-y-6">
      <header className="rounded-3xl border border-indigo-100 bg-gradient-to-br from-indigo-50 via-white to-blue-50 p-5 shadow-xs sm:p-7">
        <a href={typeof window === "undefined" ? "/" : window.location.pathname}
          className="mb-4 inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-indigo-200 bg-white px-3 py-2 text-xs font-black text-indigo-700 hover:bg-indigo-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600">
          <ArrowLeft className="h-4 w-4" /> Ke halaman utama NEO ILMA
        </a>
        <div className="flex items-start gap-3 sm:gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-700 sm:h-14 sm:w-14">
            <History className="h-6 w-6" />
          </div>
          <div>
            <div className="text-[10px] font-black uppercase tracking-wider text-indigo-600">Ruang Belajar · Materi Historis</div>
            <h1 className="mt-1 font-display text-xl font-black tracking-tight text-slate-900 sm:text-2xl">Cari Materi Tahun Sebelumnya</h1>
            <p className="mt-2 max-w-3xl text-xs font-medium leading-relaxed text-slate-600 sm:text-sm">
              Abu wa Ummu dapat mencari latihan dari tahun ajaran sebelumnya. Kelas dan mapel awal sudah disiapkan, tetapi semuanya bisa diubah tanpa mengubah halaman belajar utama.
            </p>
          </div>
        </div>
      </header>

      <section aria-label="Filter materi historis" className="space-y-4 rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="space-y-1.5">
            <span className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wide text-slate-600"><GraduationCap className="h-3.5 w-3.5" /> Kelas</span>
            <select id="history-class" value={filters.selectedClass} onChange={(e) => selectClass(e.target.value)} className={inputClasses}>
              <option value="All">Semua Kelas</option>
              {ALL_SCHOOL_CLASSES.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <label className="space-y-1.5">
            <span className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wide text-slate-600"><BookOpenText className="h-3.5 w-3.5" /> Mata Pelajaran</span>
            <select id="history-subject" value={filters.subject} onChange={(e) => selectSubject(e.target.value)} className={inputClasses}>
              <option value="All">Semua Mata Pelajaran</option>
              {subjectOptions.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <label className="space-y-1.5">
            <span className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wide text-slate-600"><CalendarDays className="h-3.5 w-3.5" /> Tahun Ajaran</span>
            <select id="history-year" value={filters.academicYear} onChange={(e) => selectYear(e.target.value)} className={inputClasses}>
              {yearOptions.map((year) => <option key={year} value={year}>{year}</option>)}
            </select>
          </label>
          <label className="space-y-1.5">
            <span className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wide text-slate-600"><CalendarDays className="h-3.5 w-3.5" /> Semester</span>
            <select id="history-semester" value={filters.semester} onChange={(e) => selectSemester(e.target.value as HistoricalSemester)} className={inputClasses}>
              <option value="All">Semua Semester</option>
              <option value="1">Semester 1 + materi umum</option>
              <option value="2">Semester 2 + materi umum</option>
            </select>
          </label>
        </div>

        <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto_auto]">
          <div>
            <label htmlFor="history-query" className="mb-1.5 block text-[11px] font-black uppercase tracking-wide text-slate-600">Cari Materi atau Pengunggah</label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input id="history-query" type="search" value={filters.query} onChange={(e) => patch({ query: e.target.value })}
                placeholder="Cari judul, topik, atau nama pengunggah..."
                className="min-h-[46px] w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 text-xs font-medium text-slate-900 outline-none placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 sm:text-sm" />
            </div>
            <p className="mt-1 pl-1 text-[10px] text-slate-500">Bisa pakai beberapa kata kunci dipisahkan titik koma (;), misalnya review; Sony.</p>
          </div>
          <label className="flex min-w-[180px] flex-col gap-1.5">
            <span className="flex items-center gap-1 text-[11px] font-black uppercase tracking-wide text-slate-600"><ArrowDownUp className="h-3.5 w-3.5" /> Urutkan</span>
            <select id="history-sort" value={filters.sort} onChange={(e) => patch({ sort: e.target.value as ResourceSortMode })} className={inputClasses}>
              <option value="newest">Terbaru</option>
              <option value="oldest">Terlama</option>
              <option value="title">Judul A–Z</option>
              <option value="hierarchy">Bab & Topik</option>
            </select>
          </label>
          <button type="button" aria-expanded={showAdvanced} aria-controls="material-filter-panel"
            onClick={() => setShowAdvanced((v) => !v)}
            className={`mt-auto inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border px-4 py-2 text-xs font-black ${showAdvanced || hasAdvancedFilters ? "border-indigo-300 bg-indigo-50 text-indigo-700" : "border-slate-300 bg-white text-slate-700 hover:border-indigo-300"}`}>
            <Filter className="h-4 w-4" /> Saring Bab & Topik {hasAdvancedFilters ? "• Aktif" : ""}
          </button>
        </div>

        {showAdvanced && (
          <MaterialFilterPanel
            chapter={filters.chapter} topic={filters.topic} type={filters.type}
            chapterData={chapterData} topicData={topicData} typeData={typeData}
            onChapterChange={(value) => patch({ chapter: value, topic: SELECT_ALL, type: SELECT_ALL })}
            onTopicChange={(value) => patch({ topic: value, type: SELECT_ALL })}
            onTypeChange={(value) => patch({ type: value })}
            onReset={resetContentFilters}
          />
        )}
      </section>

      {isLoading && <p role="status" className="rounded-xl bg-indigo-50 px-4 py-3 text-xs font-bold text-indigo-700">Memuat materi untuk periode yang dipilih...</p>}
      <section id="historical-results" className="space-y-4" aria-label="Hasil pencarian materi historis">
        <div className="flex flex-wrap items-center justify-between gap-3 px-1">
          <div>
            <h2 className="font-display text-base font-black text-slate-900">Materi Tahun {filters.academicYear}</h2>
            <p className="mt-1 text-xs font-medium text-slate-500">
              {filters.selectedClass === "All" ? "Semua kelas" : filters.selectedClass} · {filters.subject === "All" ? "Semua mapel" : filters.subject} · {filters.semester === "All" ? "Semua semester" : `Semester ${filters.semester} + umum`}
            </p>
          </div>
          <span className="inline-flex min-h-[36px] items-center rounded-xl bg-indigo-100 px-3 text-xs font-black text-indigo-800">{results.length} materi ditemukan</span>
        </div>

        {isLoading ? (
          <div role="status" className="rounded-2xl border border-indigo-100 bg-white px-5 py-12 text-center text-sm font-bold text-indigo-700">
            Sedang mengambil materi untuk periode ini...
          </div>
        ) : results.length === 0 ? (
          <div role="status" className="rounded-2xl border border-dashed border-indigo-200 bg-indigo-50/40 px-5 py-12 text-center">
            <BookOpenText className="mx-auto h-10 w-10 text-indigo-400" />
            <h3 className="mt-3 text-sm font-black text-slate-900">Belum ada materi untuk pilihan ini</h3>
            <p className="mx-auto mt-2 max-w-xl text-xs font-medium leading-relaxed text-slate-600">
              Coba Tahun Ajaran lain, pilih Semua Semester, atau ubah Mata Pelajaran. Materi tahun berjalan tidak dicampur ke hasil historis.
            </p>
            <button type="button" onClick={() => patch({ semester: "All", subject: "All", chapter: "All", topic: "All", type: "All", query: "" })}
              className="mt-4 inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-white px-4 py-2 text-xs font-black text-indigo-700 hover:bg-indigo-50">
              <X className="h-3.5 w-3.5" /> Perluas pencarian
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {visible.map((worksheet) => (
                <ResourceCard key={worksheet.id} worksheet={worksheet}
                  selectedClass={filters.selectedClass === "All" ? undefined : filters.selectedClass} />
              ))}
            </div>
            {totalPages > 1 && (
              <nav aria-label="Halaman materi tahun sebelumnya" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
                <span className="text-xs font-semibold text-slate-600">Halaman {page} dari {totalPages}</span>
                <div className="flex items-center gap-2">
                  <button type="button" disabled={page === 1} onClick={() => goToPage(page - 1)}
                    className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold disabled:cursor-not-allowed disabled:opacity-40">
                    <ChevronLeft className="h-4 w-4" /> Sebelumnya
                  </button>
                  <button type="button" disabled={page === totalPages} onClick={() => goToPage(page + 1)}
                    className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold disabled:cursor-not-allowed disabled:opacity-40">
                    Berikutnya <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </nav>
            )}
          </>
        )}
      </section>

      <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-center text-[11px] font-medium text-slate-500">
        Ini adalah tab pencarian materi tahun sebelumnya. Tab NEO ILMA utama tetap terbuka dengan kelas dan mapel semula.
      </div>
    </div>
  );
}
