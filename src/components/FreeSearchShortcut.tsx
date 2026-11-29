import React from "react";
import { ArrowUpRight, Compass, Search } from "lucide-react";
import { buildFreeSearchUrl } from "../utils/freeSearch";

/**
 * Distinct exploration entry point, reused in two positions:
 * - home: appears below the everyday learning journey for optional exploration
 * - resource: retains the existing post-resource CTA
 * Both always open a separate tab and never mutate family preferences.
 */
interface FreeSearchShortcutProps {
  placement?: "home" | "resource";
}

export default function FreeSearchShortcut({ placement = "resource" }: FreeSearchShortcutProps) {
  const pathname = typeof window !== "undefined" ? window.location.pathname : "/";
  const onHome = placement === "home";

  return (
    <section
      id={onHome ? "free-search-home-shortcut" : "free-search-shortcut"}
      aria-label="Jelajahi bank materi dengan Pencarian Bebas"
      className={`relative isolate overflow-hidden rounded-3xl border border-slate-700 bg-gradient-to-br from-slate-950 via-indigo-950 to-violet-900 text-white shadow-xl shadow-indigo-900/15 ${onHome ? "p-4 sm:p-5" : "p-5 sm:p-7"}`}
    >
      <div aria-hidden="true" className="pointer-events-none absolute -right-14 -top-16 h-48 w-48 rounded-full border border-white/15 bg-white/5" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-20 right-20 h-40 w-40 rounded-full bg-violet-400/10 blur-xl" />
      <div className={`relative flex flex-col sm:flex-row sm:items-center sm:justify-between ${onHome ? "gap-3" : "gap-5"}`}>
        <div className="flex min-w-0 items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-violet-300/20 text-violet-100 ring-1 ring-white/20">
            <Compass className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-200/30 bg-violet-200/10 px-2.5 py-1 text-[10px] font-black uppercase tracking-widest text-violet-200">
              <Search className="h-3 w-3" aria-hidden="true" /> Mode Eksplorasi
            </span>
            <h2 className="mt-2 text-lg font-black tracking-tight text-white sm:text-xl">
              {onHome ? "Ingin menjelajahi semua materi?" : "Mau mencari materi di luar kelas anak?"}
            </h2>
            <p className="mt-1 max-w-2xl text-xs font-medium leading-relaxed text-slate-200 sm:text-sm">
              {onHome
                ? "Pencarian Bebas membuka seluruh bank materi, tanpa batas kelas atau periode. Ruang Belajar harian tetap di sini."
                : <>Gunakan <strong className="text-white">Pencarian Bebas</strong> untuk menjelajahi semua kelas, mapel, tahun ajaran, dan semester. Ruang Belajar harian tetap aman di tab ini.</>}
            </p>
          </div>
        </div>
        <a
          id={onHome ? "btn-open-free-search-home" : "btn-open-free-search"}
          href={buildFreeSearchUrl(pathname)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Buka Pencarian Bebas di tab baru"
          className="inline-flex min-h-[52px] shrink-0 items-center justify-center gap-2 rounded-xl bg-amber-300 px-5 py-3 text-sm font-black text-slate-950 shadow-md shadow-slate-950/20 transition-all hover:bg-amber-200 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:ring-offset-2 focus-visible:ring-offset-indigo-950"
        >
          <Search className="h-4 w-4" aria-hidden="true" />
          Buka Pencarian Bebas
          <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
        </a>
      </div>
      <p className="relative mt-3 text-[11px] font-semibold text-violet-200 sm:text-right">
        <ArrowUpRight className="mr-1 inline h-3 w-3" aria-hidden="true" /> Membuka tab baru · tidak mengubah kelas anak
      </p>
    </section>
  );
}
