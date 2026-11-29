import React, { useEffect, useRef, useState } from "react";
import { ArrowUpRight, KeyRound, LockKeyhole, X } from "lucide-react";
import { readSubmissionAccessResponse } from "../utils/submissionAccessResponse";

interface SubmissionPortalDialogProps {
  open: boolean;
  onClose: () => void;
}

function isTrustedPortalUrl(candidate: unknown): candidate is string {
  if (typeof candidate !== "string") return false;
  try {
    const parsed = new URL(candidate);
    return parsed.protocol === "https:" &&
      parsed.hostname === "script.google.com" &&
      /^\/macros\/s\/[^/]+\/exec$/.test(parsed.pathname);
  } catch {
    return false;
  }
}

export default function SubmissionPortalDialog({ open, onClose }: SubmissionPortalDialogProps) {
  const [pin, setPin] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [verifiedUrl, setVerifiedUrl] = useState("");
  const pinRef = useRef<HTMLInputElement>(null);
  const wasOpen = useRef(false);

  useEffect(() => {
    if (!open) {
      wasOpen.current = false;
      return;
    }
    if (!wasOpen.current) {
      setPin("");
      setError("");
      setVerifiedUrl("");
      wasOpen.current = true;
    }
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    pinRef.current?.focus();
    return () => { document.body.style.overflow = oldOverflow; };
  }, [open]);

  if (!open) return null;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting) return;
    if (!/^\d{6}$/.test(pin)) {
      setError("Masukkan PIN akses enam digit.");
      return;
    }
    setSubmitting(true);
    setError("");
    setVerifiedUrl("");
    try {
      const response = await fetch("/api/submission-access", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        cache: "no-store",
        body: JSON.stringify({ pin }),
      });
      const result = await readSubmissionAccessResponse(response);
      if (!isTrustedPortalUrl(result.url)) {
        throw new Error("Alamat Submission Portal tidak valid.");
      }
      // Avoid popup blockers caused by asynchronous verification: show a
      // trusted, user-clickable target=_blank link after PIN is verified.
      setVerifiedUrl(result.url);
      setPin("");
    } catch (err) {
      setError(
        err instanceof TypeError
          ? "Koneksi ke endpoint verifikasi PIN gagal. Pastikan backend AI Studio/Vercel berjalan."
          : err instanceof Error && err.message
            ? err.message
            : "Tidak dapat memverifikasi PIN. Periksa koneksi dan coba lagi."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="submission-gate-title"
        aria-describedby="submission-gate-description"
        onKeyDown={(event) => { if (event.key === "Escape") onClose(); }}
        className="max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl sm:p-7"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-700">
            <LockKeyhole className="h-6 w-6" aria-hidden="true" />
          </div>
          <button type="button" onClick={onClose} aria-label="Tutup dialog" className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-700">
            <X className="h-5 w-5" />
          </button>
        </div>
        <p className="mt-4 text-[10px] font-black uppercase tracking-widest text-slate-500">Akses Khusus Guru</p>
        <h2 id="submission-gate-title" className="mt-1 text-xl font-black tracking-tight text-slate-950">Masuk ke Submission Portal</h2>
        <p id="submission-gate-description" className="mt-2 text-xs font-medium leading-relaxed text-slate-600">
          Masukkan PIN dari admin sekolah sebelum membuka portal pengumpulan materi.
        </p>

        {verifiedUrl ? (
          <div className="mt-6 space-y-3">
            <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs font-bold text-emerald-800">PIN terverifikasi. Portal siap dibuka.</p>
            <a
              id="submission-verified-link"
              href={verifiedUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onClose}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-black text-white transition-colors hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-600"
            >
              Buka Submission Portal
              <ArrowUpRight className="h-4 w-4" />
            </a>
            <p className="text-center text-[11px] font-medium text-slate-500">Membuka tab baru. Halaman belajar ini tetap terbuka.</p>
          </div>
        ) : (
          <form className="mt-5 space-y-3" onSubmit={(event) => { void handleSubmit(event); }}>
            <label htmlFor="submission-access-pin" className="flex items-center gap-1.5 text-xs font-black text-slate-700"><KeyRound className="h-3.5 w-3.5" /> PIN Submission</label>
            <input
              ref={pinRef}
              id="submission-access-pin"
              type="password"
              inputMode="numeric"
              autoComplete="off"
              maxLength={6}
              pattern="[0-9]{6}"
              required
              value={pin}
              onChange={(event) => { setPin(event.target.value.replace(/\D/g, "").slice(0, 6)); setError(""); }}
              placeholder="6 digit PIN"
              aria-invalid={Boolean(error)}
              className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-center text-lg font-black tracking-[0.3em] text-slate-800 focus:border-slate-600 focus:outline-none focus:ring-2 focus:ring-slate-500/20"
            />
            {error && <p role="alert" className="text-xs font-semibold text-rose-700">{error}</p>}
            <button
              id="btn-verify-submission-pin"
              type="submit"
              disabled={submitting || pin.length !== 6}
              className="inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-black text-white transition-colors hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? "Memverifikasi PIN..." : "Verifikasi PIN"}
            </button>
          </form>
        )}
        <p className="mt-4 text-center text-[10px] font-medium text-slate-500">PIN akses guru berbeda dari PIN Admin Approval.</p>
      </div>
    </div>
  );
}
