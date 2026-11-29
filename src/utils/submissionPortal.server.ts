/**
 * NEO ILMA temporary teacher entry gate (V3.7.2b).
 *
 * SERVER-ONLY module. Never import this module from browser components.
 * This gate only controls the navigation from NEO ILMA into the separate
 * Google Apps Script Submission Portal. The GAS Web App MUST enforce its
 * own access rules because its /exec URL may also be opened directly.
 */
import { createHash, timingSafeEqual } from "node:crypto";

const DEFAULT_PORTAL_URL =
  "https://script.google.com/macros/s/AKfycbxDBKmKwj0qTwY6y8dnfkM04gEGTxvKaUC3dZHGaqrIvBl15qfvNzOnST1B7CP9TYmE-g/exec";

// Private release fallback, meant only for short-term school operations.
// Override on the server with SUBMISSION_ACCESS_PIN when possible.
const TEMPORARY_PIN_FALLBACK = "787898";

export function getSubmissionPortalUrl(
  configured: string | undefined = process.env.SUBMISSION_PORTAL_URL,
): string {
  const raw = (configured || DEFAULT_PORTAL_URL).trim();
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("Submission Portal URL is not a valid URL.");
  }
  if (
    url.protocol !== "https:" ||
    url.hostname !== "script.google.com" ||
    !/^\/macros\/s\/[^/]+\/exec$/.test(url.pathname)
  ) {
    throw new Error("Submission Portal URL must be a deployed Google Apps Script /exec URL.");
  }
  return url.toString();
}

export function verifySubmissionPin(
  pin: unknown,
  configured: string | undefined = process.env.SUBMISSION_ACCESS_PIN,
): boolean {
  const candidate = typeof pin === "string" ? pin : "";
  const expected = (configured || TEMPORARY_PIN_FALLBACK).trim();
  if (!/^\d{6}$/.test(candidate) || !/^\d{6}$/.test(expected)) return false;

  // Same-length hashes avoid leaking partial prefix matches through timing.
  const left = createHash("sha256").update(candidate, "utf8").digest();
  const right = createHash("sha256").update(expected, "utf8").digest();
  return timingSafeEqual(left, right);
}

export function isSubmissionPath(pathname: string): boolean {
  return /(?:^|\/)submission\/?$/i.test(pathname);
}
