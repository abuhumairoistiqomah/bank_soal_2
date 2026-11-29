/**
 * Report useful, non-sensitive diagnostics for HTTP errors from the NEO ILMA API.
 * This does not make an unavailable upstream appear healthy or modify cache.
 * The last successful resource cache remains the responsibility of App.tsx.
 */
export type ApiRequestKind = "Resource API" | "Metadata API";

export async function describeApiHttpError(response: Response, kind: ApiRequestKind): Promise<Error> {
  const status = response.status;
  const base = `${kind} HTTP ${status}`;
  let body = "";
  try {
    // Never display an entire HTML error document or raw server trace.
    body = (await response.text()).slice(0, 4_096);
  } catch {
    // A closed connection itself is useful evidence of an upstream failure.
  }

  let serverMessage = "";
  try {
    const parsed: unknown = JSON.parse(body);
    if (parsed && typeof parsed === "object") {
      const payload = parsed as { error?: unknown; message?: unknown };
      const candidate = typeof payload.error === "string" ? payload.error
        : typeof payload.message === "string" ? payload.message : "";
      // Keep response detail short, printable and suitable for parents.
      serverMessage = candidate.replace(/[\x00-\x1F\x7F]/g, " ").trim().slice(0, 180);
    }
  } catch {
    // Vercel/hosting errors are often HTML rather than our JSON contract.
  }

  if (serverMessage) return new Error(`${base} — ${serverMessage}`);
  if (status >= 500) {
    return new Error(`${base} — Server API bermasalah atau timeout. Cek /api/health dan log server AI Studio/Vercel. Materi tersimpan tetap ditampilkan bila tersedia.`);
  }
  if (status === 404) return new Error(`${base} — Endpoint tidak ditemukan. Periksa bahwa backend API ikut ter-deploy.`);
  if (status === 401 || status === 403) return new Error(`${base} — Akses API ditolak. Periksa konfigurasi dan izin deployment.`);
  return new Error(`${base} — Gagal mengambil data dari API.`);
}
