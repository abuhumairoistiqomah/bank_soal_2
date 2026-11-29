import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowDownUp,
  BookOpen,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  Compass,
  Filter,
  GraduationCap,
  Library,
  RotateCcw,
  Search,
} from "lucide-react";
import type { Worksheet } from "../types";
import { ALL_SCHOOL_CLASSES } from "../utils/classConfig";
import {
  FREE_SEARCH_PAGE_SIZE,
  filterFreeSearchResources,
  parseFreeSearchFilters,
  serializeFreeSearchFilters,
  type FreeSearchFilters,
  type FreeSearchSemester,
} from "../utils/freeSearch";
import {
  filterAndSearchWorksheets,
  getAcademicYearCounts,
  getChapterCounts,
  getSubjectCounts,
  getTopicCounts,
  getTypeCounts,
  normalizeCompare,
  type ResourceSortMode,
} from "../utils/resourceFilters";
import { classifySemester } from "../utils/smartContext";
import MaterialFilterPanel from "./MaterialFilterPanel";
import ResourceCard from "./ResourceCard";

interface Props {
  worksheets: Worksheet[];
}
const ALL = "All";
const inputClasses = "min-h-[46px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-bold text-slate-800 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/20 sm:text-sm";

/** Standalone explorer. It never calls the family preference handlers. */
export default function FreeSearchExplorer({ worksheets }: Props) {
  const [filters, setFilters] = useState<FreeSearchFilters>(() =>
    parseFreeSearchFilters(typeof window === "undefined" ? "" : window.location.search),
  );
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [page, setPage] = useState(1);

  const validRows = useMemo(() =>
    worksheets.filter((w) => classifySemester(w.semester) !== "invalid"),
    [worksheets],
  );

  const yearData = useMemo(() => getAcademicYearCounts(validRows), [validRows]);

  // Each cascading menu is built using the same period context as the result set.
  const periodRows = useMemo(() =>
    filterAndSearchWorksheets(validRows, {
      selectedAcademicYear: filters.academicYear,
      selectedSemester: filters.semester,
      selectedClass: ALL,
      selectedSubject: ALL,
      selectedChapter: ALL,
      selectedTopic: ALL,
      selectedType: ALL,
      searchQuery: "",
    }),
    [validRows, filters.academicYear, filters.semester],
  );
  const classRows = useMemo(() =>
    filterAndSearchWorksheets(periodRows, {
      selectedClass: filters.selectedClass,
      selectedSubject: ALL,
      selectedChapter: ALL,
      selectedTopic: ALL,
      selectedType: ALL,
      searchQuery: "",
    }),
    [periodRows, filters.selectedClass],
  );
  const subjectData = useMemo(() => getSubjectCounts(classRows, ALL), [classRows]);
  const subjectRows = useMemo(() =>
    filterAndSearchWorksheets(classRows, {
      selectedClass: ALL,
      selectedSubject: filters.subject,
      selectedChapter: ALL,
      selectedTopic: ALL,
      selectedType: ALL,
      searchQuery: "",
    }),
    [classRows, filters.subject],
  );

  const chapterData = useMemo(() => getChapterCounts(subjectRows, ALL, ALL), [subjectRows]);
  const topicData = useMemo(() => getTopicCounts(subjectRows, ALL, ALL, filters.chapter), [subjectRows, filters.chapter]);
  const typeData = useMemo(() => getTypeCounts(subjectRows, ALL, ALL, filters.chapter, filters.topic), [subjectRows, filters.chapter, filters.topic]);
  const results = useMemo(() => filterFreeSearchResources(worksheets, filters), [worksheets, filters]);
  const totalPages = Math.max(1, Math.ceil(results.length / FREE_SEARCH_PAGE_SIZE));
  const visible = useMemo(() =>
    results.slice((page - 1) * FREE_SEARCH_PAGE_SIZE, page * FREE_SEARCH_PAGE_SIZE),
    [results, page],
  );

  useEffect(() => setPage(1), [filters]);

  // This writes only the URL of the explorer tab, not the family tab or localStorage.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const target = serializeFreeSearchFilters(window.location.pathname, filters);
    const current = `${window.location.pathname}${window.location.search}`;
    if (current !== target) window.history.replaceState(null, "", target);
  }, [filters]);

  const patch = (changes: Partial<FreeSearchFilters>) =>
    setFilters((prev) => ({ ...prev, ...changes }));
  const resetContent = () => patch({ chapter: ALL, topic: ALL, type: ALL, query: "" });
  const resetAll = () => {
    setFilters(parseFreeSearchFilters("?mode=free"));
    setShowAdvanced(false);
    setPage(1);
  };
  const selectYear = (academicYear: string) => patch({ academicYear, chapter: ALL, topic: ALL, type: ALL });
  const selectClass = (selectedClass: string) => patch({ selectedClass, subject: ALL, chapter: ALL, topic: ALL, type: ALL });
  const selectSubject = (subject: string) => patch({ subject, chapter: ALL, topic: ALL, type: ALL });
  const selectSemester = (semester: FreeSearchSemester) => patch({ semester, chapter: ALL, topic: ALL, type: ALL });
  const hasAdvanced = filters.chapter !== ALL || filters.topic !== ALL || filters.type !== ALL;
  const selectedSubjectAvailable = subjectData.list.some((item) => normalizeCompare(item.name) === normalizeCompare(filters.subject));
  const goToPage = (target: number) => {
    setPage(Math.max(1, Math.min(totalPages, target)));
    const anchor = document.getElementById("free-search-results");
    if (anchor) anchor.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div id="free-search-explorer" className="space-y-6">
      <header className="overflow-hidden rounded-3xl border border-violet-300/20 bg-gradient-to-br from-slate-950 via-indigo-950 to-violet-900 p-5 text-white shadow-lg sm:p-7">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-violet-300/20 text-violet-100 ring-1 ring-white/20">
            <Compass className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <span className="inline-flex items-center rounded-full border border-violet-200/30 bg-white/10 px-2.5 py-1 text-[10px] font-black uppercase tracking-widest text-violet-100">Mode Eksplorasi · Tab Terpisah</span>
            <h1 className="mt-2 font-display text-xl font-black tracking-tight text-white sm:text-2xl">Pencarian Bebas NEO ILMA</h1>
            <p className="mt-2 max-w-3xl text-xs font-medium leading-relaxed text-slate-200 sm:text-sm">
              Jelajahi seluruh bank materi tanpa batasan kelas dan semester anak. Pilih filter yang dibutuhkan, atau langsung ketik kata kunci. Tab Ruang Belajar utama tidak berubah.
            </p>
          </div>
        </div>
      </header>

      <section className="space-y-4 rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6" aria-label="Filter pencarian bebas">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-black text-slate-900">Jelajahi Semua Materi</h2>
            <p className="mt-0.5 text-xs font-medium text-slate-500">Semua filter opsional · hasil diperbarui otomatis</p>
          </div>
          <button id="free-search-reset" type="button" onClick={resetAll}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100">
            <RotateCcw className="h-4 w-4" aria-hidden="true" /> Reset semua filter
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="space-y-1.5">
            <span className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wide text-slate-700"><CalendarRange className="h-3.5 w-3.5" /> Tahun Ajaran</span>
            <select id="free-year" value={filters.academicYear} onChange={(event) => selectYear(event.target.value)} className={inputClasses}>
              <option value="All">Semua Tahun Ajaran</option>
              {yearData.list.map((year) => <option key={year.name} value={year.name}>{year.name} ({year.count})</option>)}
              {filters.academicYear !== ALL && !yearData.list.some((year) => year.name === filters.academicYear) &&
                <option value={filters.academicYear}>{filters.academicYear} (belum tersedia)</option>}
            </select>
          </label>
          <label className="space-y-1.5">
            <span className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wide text-slate-700"><GraduationCap className="h-3.5 w-3.5" /> Kelas</span>
            <select id="free-class" value={filters.selectedClass} onChange={(event) => selectClass(event.target.value)} className={inputClasses}>
              <option value="All">Semua Kelas</option>
              {ALL_SCHOOL_CLASSES.map((className) => <option key={className} value={className}>{className}</option>)}
            </select>
          </label>
          <label className="space-y-1.5">
            <span className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wide text-slate-700"><Library className="h-3.5 w-3.5" /> Mata Pelajaran</span>
            <select id="free-subject" value={filters.subject} onChange={(event) => selectSubject(event.target.value)} className={inputClasses}>
              <option value="All">Semua Mata Pelajaran</option>
              {subjectData.list.map((item) => <option key={item.name} value={item.name}>{item.name} ({item.count})</option>)}
              {filters.subject !== ALL && !selectedSubjectAvailable &&
                <option value={filters.subject}>{filters.subject} (belum tersedia)</option>}
            </select>
          </label>
          <label className="space-y-1.5">
            <span className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wide text-slate-700"><BookOpen className="h-3.5 w-3.5" /> Semester</span>
            <select id="free-semester" value={filters.semester} onChange={(event) => selectSemester(event.target.value as FreeSearchSemester)} className={inputClasses}>
              <option value="All">Semua Semester</option>
              <option value="1">Semester 1 + materi umum</option>
              <option value="2">Semester 2 + materi umum</option>
            </select>
          </label>
        </div>

        <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto_auto]">
          <div>
            <label htmlFor="free-query" className="mb-1.5 block text-[11px] font-black uppercase tracking-wide text-slate-700">Cari Judul, Topik, atau Nama Pengunggah</label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input id="free-query" type="search" value={filters.query} onChange={(event) => patch({ query: event.target.value })}
                placeholder="Cari materi di seluruh NEO ILMA..."
                className="min-h-[46px] w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 text-xs font-medium text-slate-900 outline-none placeholder:text-slate-400 focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20 sm:text-sm" />
            </div>
            <p className="mt-1 pl-1 text-[10px] text-slate-500">Beberapa kata kunci dipisahkan titik koma (;), misalnya <strong>review; Sony</strong>.</p>
          </div>
          <label className="flex min-w-[180px] flex-col gap-1.5">
            <span className="flex items-center gap-1 text-[11px] font-black uppercase tracking-wide text-slate-700"><ArrowDownUp className="h-3.5 w-3.5" /> Urutkan</span>
            <select id="free-sort" value={filters.sort} onChange={(event) => patch({ sort: event.target.value as ResourceSortMode })} className={inputClasses}>
              <option value="newest">Terbaru — ID terbesar</option>
              <option value="oldest">Terlama — ID terkecil</option>
              <option value="title">Judul A–Z</option>
              <option value="hierarchy">Bab & Topik</option>
            </select>
          </label>
          <button id="free-advanced-button" type="button" aria-expanded={showAdvanced} aria-controls="material-filter-panel"
            onClick={() => setShowAdvanced((value) => !value)}
            className={`mt-auto inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-black ${showAdvanced || hasAdvanced ? "border-violet-300 bg-violet-50 text-violet-700" : "border-slate-300 bg-white text-slate-700 hover:border-violet-300"}`}>
            <Filter className="h-4 w-4" /> Saring Bab & Topik {hasAdvanced ? "· Aktif" : ""}
          </button>
        </div>

        {showAdvanced && <MaterialFilterPanel
          chapter={filters.chapter} topic={filters.topic} type={filters.type}
          chapterData={chapterData} topicData={topicData} typeData={typeData}
          onChapterChange={(chapter) => patch({ chapter, topic: ALL, type: ALL })}
          onTopicChange={(topic) => patch({ topic, type: ALL })}
          onTypeChange={(type) => patch({ type })}
          onReset={resetContent}
        />}
      </section>

      <section id="free-search-results" className="scroll-mt-24 space-y-4" aria-label="Hasil pencarian bebas">
        <div className="flex flex-wrap items-center justify-between gap-3 px-1">
          <div>
            <h2 className="font-display text-base font-black text-slate-900">Hasil Pencarian Bebas</h2>
            <p className="mt-1 text-xs font-medium text-slate-500">
              {filters.academicYear === ALL ? "Semua tahun" : filters.academicYear} · {filters.selectedClass === ALL ? "Semua kelas" : filters.selectedClass} · {filters.subject === ALL ? "Semua mapel" : filters.subject} · {filters.semester === ALL ? "Semua semester" : `Semester ${filters.semester} + umum`}
            </p>
          </div>
          <span className="inline-flex min-h-[36px] items-center rounded-xl bg-violet-100 px-3 text-xs font-black text-violet-800">{results.length} materi ditemukan</span>
        </div>

        {results.length === 0 ? (
          <div role="status" className="rounded-2xl border border-dashed border-violet-200 bg-violet-50/50 px-5 py-12 text-center">
            <Search className="mx-auto h-9 w-9 text-violet-400" aria-hidden="true" />
            <h3 className="mt-3 text-sm font-black text-slate-900">Tidak ditemukan materi yang sesuai</h3>
            <p className="mx-auto mt-2 max-w-lg text-xs font-medium leading-relaxed text-slate-600">Coba hapus kata kunci, pilih Semua Kelas, atau ganti Tahun Ajaran dan Semester.</p>
            <button type="button" onClick={resetAll}
              className="mt-4 inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-violet-700 px-4 text-xs font-black text-white hover:bg-violet-800">
              <RotateCcw className="h-4 w-4" /> Lihat semua materi
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {visible.map((worksheet) => <ResourceCard
                key={worksheet.id}
                worksheet={worksheet}
                selectedClass={filters.selectedClass === ALL ? undefined : filters.selectedClass}
              />)}
            </div>
            {totalPages > 1 && <nav aria-label="Halaman pencarian bebas" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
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
            </nav>}
          </>
        )}
      </section>

      <div className="rounded-xl border border-violet-100 bg-violet-50 px-4 py-3 text-center text-[11px] font-semibold text-violet-800">
        Pencarian Bebas berjalan di tab ini saja. Untuk kegiatan belajar harian, kembali ke tab Ruang Belajar yang sudah terbuka.
      </div>
    </div>
  );
}
