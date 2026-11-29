/**
 * V3.7.2f: canonical GAS teacher portal entry.
 *
 * The existing GAS portal enforces its own teacher PIN. Do not duplicate
 * the PIN check in NEO ILMA: browser and serverless preview environments
 * can fail independently, and the second gate does not protect the GAS URL.
 *
 * This is an external URL, not a credential. Keep the code free of PINs.
 */
const DEPLOYED_GAS_SUBMISSION_URL = 'https://script.google.com/macros/s/AKfycbxDBKmKwj0qTwY6y8dnfkM04gEGTxvKaUC3dZHGaqrIvBl15qfvNzOnST1B7CP9TYmE-g/exec';

export function getTeacherPortalUrl(configured?: string): string | null {
  const raw = (configured || DEPLOYED_GAS_SUBMISSION_URL).trim();
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "https:" || parsed.hostname !== "script.google.com" ||
        !/^\/macros\/s\/[^/]+\/exec$/.test(parsed.pathname)) return null;
    return parsed.toString();
  } catch { return null; }
}
