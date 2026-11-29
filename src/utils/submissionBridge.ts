/** Pure, frontend-only helpers for the optional Submission link gate. */
export function isValidSubmissionPin(candidate: string, expected: string): boolean {
  // A blank/unconfigured PIN must NEVER unlock the link.
  return /^\d{6}$/.test(expected) && candidate === expected;
}

export function isTrustedSubmissionPortalUrl(candidate: unknown): candidate is string {
  if (typeof candidate !== "string") return false;
  try {
    const url = new URL(candidate);
    return url.protocol === "https:" &&
      url.hostname === "script.google.com" &&
      url.username === "" &&
      url.password === "" &&
      url.search === "" &&
      url.hash === "" &&
      /^\/macros\/s\/[a-zA-Z0-9_-]+\/exec$/.test(url.pathname);
  } catch {
    return false;
  }
}
