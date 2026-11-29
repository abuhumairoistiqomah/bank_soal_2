import React, { useEffect, useRef, useState } from "react";
import { ArrowUpRight, KeyRound, LockKeyhole, X } from "lucide-react";
import { SUBMISSION_ACCESS_PIN, SUBMISSION_PORTAL_URL } from "../config/submissionBridge";
import { isTrustedSubmissionPortalUrl, isValidSubmissionPin } from "../utils/submissionBridge";

interface SubmissionPinDialogProps {
  open: boolean;
  onClose: () => void;
}

/**
 * Deliberately contains NO fetch, google.script.run, API calls or persistence.
 * NEO ILMA only checks a lightweight local PIN before showing an external link.
 * Anyone who knows the GAS URL can still access it directly.
 */
export default function SubmissionPinDialog({ open, onClose }: SubmissionPinDialogProps) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [linkUnlocked, setLinkUnlocked] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setPin("");
    setError("");
    setLinkUnlocked(false);
    const priorOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    // Wait for the newly rendered input to exist before focusing it.
    const frame = window.requestAnimationFrame(() => inputRef.current?.focus());
    return () => {
      window.cancelAnimationFrame(frame);
      document.body.style.overflow = priorOverflow;
    };
  }, [open]);

  if (!open) return null;

  function handleUnlock(event: React.FormEvent) {
    event.preventDefault();
    if (!isTrustedSubmissionPortalUrl(SUBMISSION_PORTAL_URL)) {
      setError("Alamat Submission Portal belum dikonfigurasi dengan benar.");
      return;
    }
    if (!isValidSubmissionPin(pin, SUBMISSION_ACCESS_PIN)) {
      setError("PIN tidak sesuai. Silakan coba lagi.");
      return;
    }
    setPin("");
    setError("");
    setLinkUnlocked(true);
  }

  return (
    <div
      className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm"
      onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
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
        <p className="mt-4 text-[10px] font-black uppercase tracking-widest text-slate-500">Akses Guru</p>
        <h2 id="submission-gate-title" className="mt-1 text-xl font-black tracking-tight text-slate-950">Masuk ke Submission Portal</h2>
        <p id="submission-gate-description" className="mt-2 text-xs font-medium leading-relaxed text-slate-600">
          Masukkan PIN sekolah untuk membuka tautan ke Submission Portal yang terpisah.
        </p>

        {linkUnlocked ? (
          <div className="mt-6 space-y-3">
            <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs font-bold text-emerald-800">
              PIN sesuai. Tautan Portal Guru sudah terbuka.
            </p>
            <a
              id="submission-verified-link"
              href={SUBMISSION_PORTAL_URL}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onClose}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-black text-white transition-colors hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-600"
            >
              Buka Submission Portal <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </a>
            <p className="text-center text-[11px] font-medium text-slate-500">Portal terbuka di tab baru; NEO ILMA tetap terbuka.</p>
          </div>
        ) : (
          <form className="mt-5 space-y-3" onSubmit={handleUnlock}>
            <label htmlFor="submission-access-pin" className="flex items-center gap-1.5 text-xs font-black text-slate-700">
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" /> PIN Portal Guru
            </label>
            <input
              id="submission-access-pin"
              ref={inputRef}
              type="password"
              inputMode="numeric"
              autoComplete="off"
              maxLength={6}
              pattern="[0-9]{6}"
              value={pin}
              onChange={(event) => { setPin(event.target.value.replace(/\D/g, "").slice(0, 6)); setError(""); }}
              placeholder="Masukkan 6 digit PIN"
              aria-invalid={Boolean(error)}
              className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-center text-lg font-black tracking-[0.3em] text-slate-800 focus:border-slate-600 focus:outline-none focus:ring-2 focus:ring-slate-500/20"
            />
            {error && <p role="alert" className="text-xs font-semibold text-rose-700">{error}</p>}
            <button
              id="btn-verify-submission-pin"
              type="submit"
              disabled={pin.length !== 6}
              className="inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-black text-white transition-colors hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Buka Akses
            </button>
          </form>
        )}
        <p className="mt-4 text-center text-[10px] font-medium text-slate-500">PIN lokal ini hanya membatasi tautan di NEO ILMA; keamanan GAS dikelola terpisah.</p>
      </div>
    </div>
  );
}
