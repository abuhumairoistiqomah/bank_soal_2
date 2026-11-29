/**
 * V3.7.1: Optional revision protocol; NOT part of the V3.6.3 polling loop.
 * An absent or incomplete producer can never certify a cache as current.
 */
export const REVISION_PROTOCOL = "neo-ilma-revision-v1" as const;

export type RevisionUnavailableReason =
  | "tracker_missing"
  | "coverage_incomplete"
  | "invalid_marker"
  | "upstream_unsupported";

export type DataRevisionStatus = {
  kind: typeof REVISION_PROTOCOL;
  ready: boolean;
  revision: string | null;
  updatedAt: string | null;
  reason: RevisionUnavailableReason | null;
};

function unavailable(reason: RevisionUnavailableReason): DataRevisionStatus {
  return { kind: REVISION_PROTOCOL, ready: false, revision: null, updatedAt: null, reason };
}

/** Defensive parsing. Old GAS deployments return an array, never a fake revision. */
export function parseDataRevisionStatus(raw: unknown): DataRevisionStatus {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return unavailable("upstream_unsupported");
  }
  const object = raw as Record<string, unknown>;
  if (object.kind !== REVISION_PROTOCOL) {
    return unavailable("upstream_unsupported");
  }
  if (object.ready !== true) {
    const reason = object.reason;
    return unavailable(reason === "tracker_missing" || reason === "coverage_incomplete" || reason === "invalid_marker"
      ? reason : "coverage_incomplete");
  }
  const revision = typeof object.revision === "string" ? object.revision.trim() : "";
  const updatedAt = typeof object.updatedAt === "string" ? object.updatedAt.trim() : "";
  if (!/^[A-Za-z0-9._:-]{1,100}$/.test(revision) || !updatedAt ||
      !Number.isFinite(Date.parse(updatedAt))) {
    return unavailable("invalid_marker");
  }
  return { kind: REVISION_PROTOCOL, ready: true, revision, updatedAt, reason: null };
}

/** Preserve an Apps Script deployment URL and its existing query parameters. */
export function gasRevisionUrl(gasUrl: string): string {
  const url = new URL(gasUrl);
  if (url.protocol !== "https:") throw new Error("Apps Script URL must use HTTPS.");
  url.searchParams.set("view", "revision");
  return url.toString();
}
