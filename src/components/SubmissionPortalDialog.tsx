import React, { useEffect, useRef } from "react";
import { ArrowUpRight, LockKeyhole, X } from "lucide-react";
import { getTeacherPortalUrl } from "../utils/teacherPortalLink";

interface SubmissionPortalDialogProps {
  open: boolean;
  onClose: () => void;
}

/** Frontend does not verify or store the PIN. GAS verifies it before upload. */
export default function SubmissionPortalDialog({ open, onClose }: SubmissionPortalDialogProps) {
  const linkRef = useRef<HTMLAnchorElement>(null);
  const url = getTeacherPortalUrl();
  useEffect(() => {
    if (!open) return;
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    linkRef.current?.focus();
    return () => { document.body.style.overflow = oldOverflow; };
  }, [open]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm"
      onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-labelledby="submission-portal-title"
        aria-describedby="submission-portal-description"
        onKeyDown={(event) => { if (event.key === "Escape") onClose(); }}
        className="max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl sm:p-7">
        <div className="flex items-start justify-between gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-700">
            <LockKeyhole className="h-6 w-6" aria-hidden="true" />
          </div>
          <button type="button" aria-label="Tutup dialog" onClick={onClose}
            className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-700">
            <X className="h-5 w-5" />
          </button>
        </div>
        <p className="mt-4 text-[10px] font-black uppercase tracking-widest text-slate-500">Akses Khusus Guru</p>
        <h2 id="submission-portal-title" className="mt-1 text-xl font-black tracking-tight text-slate-950">Submission Portal</h2>
        <p id="submission-portal-description" className="mt-2 text-sm font-medium leading-relaxed text-slate-600">
          Buka portal guru di tab baru. <strong>Masukkan PIN sekolah pada halaman Submission Portal</strong> sebelum mengunggah materi.
        </p>
        {url ? (
          <a ref={linkRef} href={url} target="_blank" rel="noopener noreferrer" onClick={onClose}
            id="submission-open-gas-portal"
            className="mt-6 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-black text-white hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-700">
            Buka Submission Portal <ArrowUpRight className="h-4 w-4" />
          </a>
        ) : (
          <p role="alert" className="mt-6 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs font-bold text-amber-900">
            URL Submission Portal belum dikonfigurasi. Hubungi admin sekolah.
          </p>
        )}
        <p className="mt-4 text-center text-[11px] font-medium text-slate-500">
          PIN diperiksa oleh Google Apps Script, bukan oleh aplikasi bank materi ini.
        </p>
      </div>
    </div>
  );
}
