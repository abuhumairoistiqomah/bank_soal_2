/**
 * V3.7.2e: Robust, browser-side diagnostics for the teacher submission gate.
 *
 * The API may return a structured `error: {message: ...}` (particularly when
 * hosted behind a preview proxy). Never interpolate an unknown object into
 * an Error: doing so produces the unhelpful `[object Object]` notice.
 *
 * This helper is presentation-only. PIN verification remains server-side.
 */

function readableError(value: unknown, depth = 0): string | null {
  if (typeof value === "string") {
    const text = value.trim();
    if (!text || text === "[object Object]") return null;
    return text.slice(0, 240);
  }
  if (depth >= 3 || !value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  const record = value as Record<string, unknown>;
  for (const key of ["message", "detail", "error", "description", "reason"]) {
    if (key in record) {
      const found = readableError(record[key], depth + 1);
      if (found) return found;
    }
  }
  return null;
}

function errorForStatus(status: number, details: string | null): Error {
  if (status === 401) return new Error("PIN akses tidak sesuai. Silakan coba lagi.");
  if (status === 404 || status === 405) {
    return new Error(
      `Endpoint verifikasi PIN tidak tersedia (HTTP ${status}). ` +
      "Periksa apakah backend /api/submission-access berjalan di AI Studio atau Vercel."
    );
  }
  if (status === 403) {
    return new Error("Akses verifikasi PIN ditolak oleh server (HTTP 403). Periksa konfigurasi deployment.");
  }
  if (status === 429) {
    return new Error("Terlalu banyak percobaan PIN. Coba lagi nanti.");
  }
  if (status >= 500) {
    return new Error(
      `Server verifikasi PIN gagal (HTTP ${status}).` +
      (details ? ` Pesan server: ${details}` : " Periksa log backend atau deployment API.")
    );
  }
  return new Error(details || `Verifikasi PIN gagal (HTTP ${status}).`);
}

/** Return a response object or throw a human-readable Error. */
export async function readSubmissionAccessResponse(response: Response): Promise<{ url: unknown }> {
  let raw: string;
  try {
    raw = await response.text();
  } catch {
    throw new Error("Respons server verifikasi PIN tidak dapat dibaca. Periksa koneksi.");
  }

  let payload: unknown;
  try {
    payload = JSON.parse(raw);
  } catch {
    if (!response.ok) throw errorForStatus(response.status, null);
    throw new Error(
      "Server mengirim halaman/teks, bukan JSON verifikasi PIN. " +
      "Kemungkinan route /api/submission-access tidak diarahkan ke backend pada Preview."
    );
  }

  const record = payload && typeof payload === "object" && !Array.isArray(payload)
    ? payload as Record<string, unknown>
    : null;
  const details = readableError(record?.error) || readableError(record?.message);

  if (!response.ok) throw errorForStatus(response.status, details);
  if (!record || record.success !== true) {
    throw new Error(details || "Format respons server verifikasi PIN tidak sesuai.");
  }
  return { url: record.url };
}
