import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
  useMemo,
} from "react";
import Header from "./components/Header";
import DashboardStats from "./components/DashboardStats";
import DataFreshnessBar from "./components/DataFreshnessBar";
import MyClassesPanel from "./components/MyClassesPanel";
import ClassSelectionDialog from "./components/ClassSelectionDialog";
import TeacherSubmissionShortcut from "./components/TeacherSubmissionShortcut";
import SubmissionPortalDialog from "./components/SubmissionPortalDialog";
import ClassRequiredState from "./components/ClassRequiredState";
import WorksheetList from "./components/WorksheetList";
import HistoricalExplorer from "./components/HistoricalExplorer";
import FreeSearchExplorer from "./components/FreeSearchExplorer";
import { isFreeSearchMode } from "./utils/freeSearch";
import { isHistoricalMode, parseHistoricalFilters, type HistoricalFilters } from "./utils/historicalExplorer";
import { getSmartLearningContext } from "./utils/smartContext";
import type { ResourceMetadata } from "./utils/resourceMetadata";
import SettingsPanel from "./components/SettingsPanel";
import type { Worksheet } from "./types";
import { AlertCircle, RefreshCw } from "lucide-react";
import {
  activateClassPreference,
  addClassPreference,
  readClassPreferences,
  removeClassPreference,
  writeClassPreferences,
  type ClassPreferences,
} from "./utils/classPreferences";
import { shouldShowClassSelectionGate } from "./utils/classSelection";
import {
  readSmartCache,
  writeSmartCache,
  readLegacyScopedCache,
  readLegacyMetadataCache,
  readLegacyFullCache,
  removeLegacyCaches,
  isSmartCacheFresh,
  pruneSmartCache,
} from "./utils/smartCache";
import { resourceRequestDeduper } from "./utils/requestDeduper";
import { describeApiHttpError } from "./utils/apiDiagnostics";


const GAS_URL_STORAGE_KEY = "neo_ilma_gas_url";

const DEFAULT_GAS_URL =
  "https://script.google.com/macros/s/AKfycbw8GU3fdLoPqT2e1cFDeesfK5MuSvht3IJrcvPf_P8CU8y8vzyIJ4L1t8y9vMnWaiRn/exec";

const OLD_DEFAULT_URLS = new Set([
  "https://script.google.com/macros/s/AKfycbwBTRmtT5LGquctbs_o2VxvGclxGrcul6-OmOnsx_21LaUeYhVeGNXTsWVVL2bCt1I/exec",
  "https://script.google.com/macros/s/AKfycbzd4NPDov5GY-0UPZTpllomC6KbMnyD23pOUQk9hV4/dev",
  "https://script.google.com/macros/s/AKfycbzRozJ8E2jXBulDutaeql8J2zwDBCzFaZiY2_qy5L0lgNWAjZ4L0r0OPji7N0RZjv2T/exec",
]);

const ONE_HOUR_MS = 60 * 60 * 1000;

// Legacy wrappers now read the bounded V3.6.3 store first. Legacy caches
// are used only as a one-time offline fallback during migration.
type CachedResources = {
  gasUrl: string;
  savedAt: number;
  data: Worksheet[];
  fresh?: boolean;
};
function readScopedCache(gasUrl: string, scope: string): CachedResources | null {
  const hit = readSmartCache<Worksheet[]>("scoped", gasUrl, scope)
    ?? readLegacyScopedCache<Worksheet[]>(gasUrl, scope);
  return hit && Array.isArray(hit.data) ? { gasUrl, ...hit } : null;
}
function writeScopedCache(gasUrl: string, scope: string, data: Worksheet[], savedAt: number): void {
  let stored = writeSmartCache("scoped", gasUrl, scope, data, savedAt);
  if (!stored) {
    // A large V3.6.2 cache may occupy the quota. Since live data is already
    // loaded, retire this obsolete entry and retry the bounded new format.
    removeLegacyCaches("scoped", gasUrl, scope);
    stored = writeSmartCache("scoped", gasUrl, scope, data, savedAt);
  }
  if (stored) removeLegacyCaches("scoped", gasUrl, scope);
}
function readMetadataCache(gasUrl: string): ResourceMetadata | null {
  const hit = readSmartCache<ResourceMetadata>("metadata", gasUrl)
    ?? readLegacyMetadataCache<ResourceMetadata>(gasUrl);
  return hit?.data?.version === 1 ? hit.data : null;
}
function writeMetadataCache(gasUrl: string, metadata: ResourceMetadata, savedAt = Date.now()): void {
  let stored = writeSmartCache("metadata", gasUrl, "all", metadata, savedAt);
  if (!stored) {
    removeLegacyCaches("metadata", gasUrl);
    stored = writeSmartCache("metadata", gasUrl, "all", metadata, savedAt);
  }
  if (stored) removeLegacyCaches("metadata", gasUrl);
}
function readResourceCache(gasUrl: string): CachedResources | null {
  const hit = readSmartCache<Worksheet[]>("full", gasUrl)
    ?? readLegacyFullCache<Worksheet[]>(gasUrl);
  return hit && Array.isArray(hit.data) ? { gasUrl, ...hit } : null;
}
function writeResourceCache(gasUrl: string, data: Worksheet[], savedAt: number): void {
  const stored = writeSmartCache("full", gasUrl, "all", data, savedAt);
  if (!stored) {
    // Preserve an oversized legacy Free Search cache as offline fallback.
    // Never write a >1.3M-char payload into LocalStorage again.
    return;
  }
  removeLegacyCaches("full", gasUrl);
}

type FetchOptions = {
  manual?: boolean;
  showErrorWithCachedData?: boolean;
};

function getInitialGasUrl(): string {
  const saved = localStorage.getItem(GAS_URL_STORAGE_KEY);

  if (!saved || OLD_DEFAULT_URLS.has(saved)) {
    localStorage.setItem(GAS_URL_STORAGE_KEY, DEFAULT_GAS_URL);
    return DEFAULT_GAS_URL;
  }

  return saved;
}

function localHourKey(timestamp: number): string {
  const date = new Date(timestamp);

  return [
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
    date.getHours(),
  ].join("-");
}

/**
 * Refresh when the clock has crossed into a new local hour.
 *
 * Examples:
 * 00:50 -> 01:05 = refresh, even though only 15 minutes passed.
 * This matters on mobile because browsers can suspend background timers.
 */
function hasCrossedHourBoundary(
  lastUpdatedAt: number | null,
  now = Date.now(),
): boolean {
  if (!lastUpdatedAt) return true;

  return localHourKey(lastUpdatedAt) !== localHourKey(now);
}

function msUntilNextHour(): number {
  const now = new Date();
  const nextHour = new Date(now);

  nextHour.setHours(now.getHours() + 1, 0, 0, 0);

  return Math.max(
    1_000,
    nextHour.getTime() - now.getTime(),
  );
}

async function fetchWithTimeout(
  url: string,
  timeoutMs = 18_000,
): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(
    () => controller.abort(),
    timeoutMs,
  );

  try {
    return await fetch(url, {
      method: "GET",
      signal: controller.signal,
      headers: {
        Accept: "application/json",
      },
      cache: "no-store",
    });
  } finally {
    window.clearTimeout(timeoutId);
  }
}

async function parseJsonResponse(
  response: Response,
): Promise<Record<string, unknown>> {
  const text = await response.text();
  const trimmed = text.trim();
  const lower = trimmed.toLowerCase();

  if (
    lower.startsWith("<!doctype html") ||
    lower.startsWith("<html")
  ) {
    throw new Error(
      "Server returned an HTML page instead of resource data.",
    );
  }

  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    throw new Error(
      "Server returned an invalid JSON response.",
    );
  }
}

async function requestResourceRows(endpoint: string): Promise<Worksheet[]> {
  return resourceRequestDeduper.run(`resources:${endpoint}`, async () => {
    let lastError: unknown;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await fetchWithTimeout(endpoint);
        if (!response.ok) throw await describeApiHttpError(response, "Resource API");
        const payload = await parseJsonResponse(response);
        if (payload.success !== true || !Array.isArray(payload.data)) {
          throw new Error(typeof payload.error === "string" ? payload.error : "Resource API returned invalid data.");
        }
        return payload.data as Worksheet[];
      } catch (error) {
        lastError = error;
        if (attempt === 0) await new Promise(resolve => window.setTimeout(resolve, 800));
      }
    }
    throw lastError;
  });
}

async function requestMetadata(endpoint: string): Promise<ResourceMetadata> {
  return resourceRequestDeduper.run(`metadata:${endpoint}`, async () => {
    const response = await fetchWithTimeout(endpoint);
    if (!response.ok) throw await describeApiHttpError(response, "Metadata API");
    const payload = await parseJsonResponse(response);
    const next = payload.metadata as ResourceMetadata | undefined;
    if (payload.success !== true || !next || next.version !== 1) throw new Error("Metadata unavailable");
    return next;
  });
}

export default function App() {
  // A historical explorer runs in its own tab and must never modify
  // the saved active family class from the parent learning page.
  const historyMode = useRef(
    typeof window !== "undefined" && isHistoricalMode(window.location.search),
  ).current;
  const freeSearchMode = useRef(
    typeof window !== "undefined" && isFreeSearchMode(window.location.search),
  ).current;

  // Dashboard remains the main page.
  // Selecting a class only updates Resource Finder and scrolls to it.
  const [activeView, setActiveView] =
    useState<"dashboard" | "settings">("dashboard");

  // Submission entry is deliberately separate from learning and search state.
  // /submission opens the server-verified PIN dialog before revealing the GAS link.
  const [submissionGateOpen, setSubmissionGateOpen] = useState(() => {
    if (typeof window === "undefined") return false;
    const typedSubmissionPath = /(?:^|\/)submission\/?$/i.test(window.location.pathname);
    const requestedSubmissionMode = new URLSearchParams(window.location.search).get("mode") === "submission";
    return typedSubmissionPath || requestedSubmissionMode;
  });

  const initialClassPreferencesRef =
    useRef<ClassPreferences | null>(null);

  if (initialClassPreferencesRef.current === null) {
    const storedPreferences =
      readClassPreferences();

    let initialPreferences =
      storedPreferences;

    if (typeof window !== "undefined") {
      try {
        const params =
          new URLSearchParams(
            window.location.search,
          );

        const urlClass =
          params.get("class");

        if (urlClass && !historyMode && !freeSearchMode) {
          initialPreferences =
            activateClassPreference(
              storedPreferences,
              urlClass.replace(
                /-/g,
                " ",
              ),
            );
        }
      } catch {
        // Fall back to local family preferences.
      }
    }

    initialClassPreferencesRef.current =
      initialPreferences;
  }

  const initialClassPreferences =
    initialClassPreferencesRef.current;

  const [savedClasses, setSavedClasses] =
    useState<string[]>(
      () => initialClassPreferences.savedClasses,
    );

  const [selectedClass, setSelectedClass] =
    useState<string | undefined>(
      () => initialClassPreferences.activeClass,
    );

  const [gasUrl, setGasUrl] =
    useState<string>(() => getInitialGasUrl());

  const [historyPeriod, setHistoryPeriod] = useState(() => {
    const filters = parseHistoricalFilters(typeof window !== "undefined" ? window.location.search : "");
    return { className: filters.selectedClass, academicYear: filters.academicYear, semester: filters.semester };
  });
  const smartPeriod = useMemo(() => getSmartLearningContext(), []);
  // Free Search deliberately retains the full-collection endpoint.
  const scopeKey = freeSearchMode ? "all" : historyMode
    ? `history|${historyPeriod.className}|${historyPeriod.academicYear}|${historyPeriod.semester}`
    : selectedClass ? `parent|${selectedClass}|${smartPeriod.academicYear}|${smartPeriod.semester}` : "none";
  const scopeQuery = useMemo(() => {
    if (freeSearchMode || scopeKey === "none") return "";
    const params = new URLSearchParams();
    if (historyMode) {
      if (historyPeriod.className !== "All") params.set("class", historyPeriod.className);
      params.set("year", historyPeriod.academicYear);
      if (historyPeriod.semester !== "All") params.set("semester", historyPeriod.semester);
    } else {
      params.set("class", selectedClass || "");
      params.set("year", smartPeriod.academicYear);
      params.set("semester", smartPeriod.semester);
    }
    return params.toString();
  }, [freeSearchMode, historyMode, historyPeriod, scopeKey, selectedClass, smartPeriod]);
  const [metadata, setMetadata] = useState<ResourceMetadata | null>(() =>
    (freeSearchMode ? null : readMetadataCache(getInitialGasUrl()))
  );

  const initialCacheRef =
    useRef<CachedResources | null>(null);

  if (initialCacheRef.current === null) {
    initialCacheRef.current =
      (freeSearchMode ? readResourceCache(gasUrl) : readScopedCache(gasUrl, scopeKey));
  }

  const initialCache = initialCacheRef.current;

  const [worksheets, setWorksheets] =
    useState<Worksheet[]>(
      () => initialCache?.data ?? [],
    );

  const [lastUpdatedAt, setLastUpdatedAt] =
    useState<number | null>(
      () =>
        initialCache?.savedAt
          ? initialCache.savedAt
          : null,
    );

  const [loading, setLoading] =
    useState(
      () => scopeKey !== "none" && !initialCache,
    );

  const [refreshing, setRefreshing] =
    useState(false);
  const [usingCachedData, setUsingCachedData] = useState(Boolean(initialCache));

  const [error, setError] =
    useState<string | null>(null);

  const [testing, setTesting] =
    useState(false);

  const [testResult, setTestResult] =
    useState<{
      success: boolean;
      message: string;
    } | null>(null);

  // Refs prevent stale closures inside hourly/mobile lifecycle handlers.
  const worksheetsRef =
    useRef<Worksheet[]>(
      initialCache?.data ?? [],
    );

  const lastUpdatedAtRef =
    useRef<number | null>(
      initialCache?.savedAt
        ? initialCache.savedAt
        : null,
    );

  const fetchInFlightRef = useRef<{ key: string; token: number; promise: Promise<boolean>; reportError: boolean } | null>(null);
  const requestSequenceRef = useRef(0);
  const metadataRequestSequenceRef = useRef(0);
  const [loadedScopeKey, setLoadedScopeKey] = useState<string | null>(
    initialCache ? scopeKey : null
  );
  const [loadedSource, setLoadedSource] = useState<string | null>(initialCache ? gasUrl : null);
  const loadedScopeKeyRef = useRef<string | null>(initialCache ? scopeKey : null);
  const loadedSourceRef = useRef<string | null>(initialCache ? gasUrl : null);
  const metadataSourceRef = useRef(gasUrl);
  metadataSourceRef.current = gasUrl;
  function markLoaded(source: string | null, scope: string | null) {
    loadedSourceRef.current = source;
    loadedScopeKeyRef.current = scope;
    setLoadedSource(source);
    setLoadedScopeKey(scope);
  }

  useEffect(() => {
    worksheetsRef.current = worksheets;
  }, [worksheets]);

  useEffect(() => {
    lastUpdatedAtRef.current = lastUpdatedAt;
  }, [lastUpdatedAt]);

  // Clean up expired/outdated context caches on each app launch.
  useEffect(() => { pruneSmartCache(); }, []);

  // V3.2 — Persist family class profile only on the primary dashboard.
  // The historical tab must never overwrite the active class stored by it.
  useEffect(() => {
    if (historyMode || freeSearchMode) return;
    writeClassPreferences({
      savedClasses,
      ...(selectedClass
        ? { activeClass: selectedClass }
        : {}),
    });
  }, [savedClasses, selectedClass, historyMode, freeSearchMode]);

  // V3.6.3: stale-while-revalidate + source-and-scope isolation.
  const fetchWorksheets = useCallback((
    urlToFetch: string,
    options: FetchOptions = {},
  ): Promise<boolean> => {
    if (scopeKey === "none") {
      worksheetsRef.current = [];
      setWorksheets([]);
      markLoaded(urlToFetch, "none");
      setLoading(false);
      setRefreshing(false);
      return Promise.resolve(true);
    }
    const key = `${urlToFetch}|${scopeKey}`;
    // Concurrent manual, hourly, and visibility requests share one result.
    if (fetchInFlightRef.current?.key === key) {
      if (options.manual || options.showErrorWithCachedData) fetchInFlightRef.current.reportError = true;
      return fetchInFlightRef.current.promise;
    }
    const cached = freeSearchMode ? readResourceCache(urlToFetch) : readScopedCache(urlToFetch, scopeKey);
    const hadData = loadedScopeKeyRef.current === scopeKey && loadedSourceRef.current === urlToFetch;
    const cachedCurrent = cached && !hadData;
    if (cachedCurrent) {
      worksheetsRef.current = cached.data;
      lastUpdatedAtRef.current = cached.savedAt || null;
      setWorksheets(cached.data);
      setLastUpdatedAt(cached.savedAt || null);
      markLoaded(urlToFetch, scopeKey);
      setUsingCachedData(true);
    } else if (!hadData) {
      worksheetsRef.current = [];
      lastUpdatedAtRef.current = null;
      setWorksheets([]);
      setLastUpdatedAt(null);
      markLoaded(null, null);
      setUsingCachedData(false);
    }
    // Fresh data stays instant. The hour boundary or manual Refresh will
    // trigger revalidation; cached data must never be used forever.
    const fresh = hadData
      ? isSmartCacheFresh(lastUpdatedAtRef.current || 0)
      : Boolean(cached?.fresh);
    if (!options.manual && fresh) {
      setLoading(false);
      setRefreshing(false);
      setError(null);
      return Promise.resolve(true);
    }
    if (hadData || cachedCurrent) {
      setRefreshing(true);
      setLoading(false);
    } else {
      setLoading(true);
      setRefreshing(false);
    }
    if (!hadData || options.manual) setError(null);

    const token = ++requestSequenceRef.current;
    const params = new URLSearchParams();
    if (urlToFetch) params.set("url", urlToFetch);
    for (const [field, value] of new URLSearchParams(scopeQuery)) params.set(field, value);
    const endpoint = `/api/worksheets?${params.toString()}`;
    const promise = (async (): Promise<boolean> => {
      try {
        const rows = await requestResourceRows(endpoint);
        if (fetchInFlightRef.current?.token !== token) return false;
        const now = Date.now();
        worksheetsRef.current = rows;
        lastUpdatedAtRef.current = now;
        setWorksheets(rows);
        setLastUpdatedAt(now);
        markLoaded(urlToFetch, scopeKey);
        setUsingCachedData(false);
        if (freeSearchMode) writeResourceCache(urlToFetch, rows, now);
        else writeScopedCache(urlToFetch, scopeKey, rows, now);
        setError(null);
        return true;
      } catch (error) {
        if (fetchInFlightRef.current?.token !== token) return false;
        if (cachedCurrent || hadData) setUsingCachedData(true);
        if ((!cachedCurrent && !hadData) || options.showErrorWithCachedData || fetchInFlightRef.current?.reportError) {
          setError(error instanceof Error ? error.message : "Gagal memuat materi.");
        }
        return false;
      } finally {
        if (fetchInFlightRef.current?.token === token) {
          fetchInFlightRef.current = null;
          setLoading(false);
          setRefreshing(false);
        }
      }
    })();
    fetchInFlightRef.current = { key, token, promise, reportError: Boolean(options.manual || options.showErrorWithCachedData) };
    return promise;
  }, [freeSearchMode, scopeKey, scopeQuery]);

  // Metadata is independent of the active parent class and contains NO
  // individual resource rows. It powers all-time Subject Home and statistics.
  const fetchMetadata = useCallback(async (source: string, force = false) => {
    if (freeSearchMode) return;
    const cached = readSmartCache<ResourceMetadata>("metadata", source);
    if (!force && cached?.fresh && cached.data.version === 1) {
      if (metadataSourceRef.current === source) setMetadata(cached.data);
      return;
    }
    const metadataToken = ++metadataRequestSequenceRef.current;
    const params = new URLSearchParams({ view: "metadata" });
    if (source) params.set("url", source);
    try {
      const next = await requestMetadata(`/api/worksheets?${params.toString()}`);
      if (metadataToken !== metadataRequestSequenceRef.current || metadataSourceRef.current !== source) return;
      setMetadata(next);
      writeMetadataCache(source, next);
    } catch (error) {
      console.warn("NEO ILMA metadata refresh failed (last good cache retained):", error);
    }
  }, [freeSearchMode]);

  // INITIAL LOAD:
  // A fresh same-hour cache avoids redundant API work. Stale cache is
  // displayed immediately and revalidated in the background.
  useEffect(() => {
    void fetchMetadata(gasUrl);
  }, [gasUrl, fetchMetadata]);

  useEffect(() => {
    // Scope changes must invalidate older responses even if an old request
    // hasn't finished yet. Cache may make returning to a class instant.
    requestSequenceRef.current += 1;
    fetchInFlightRef.current = null;
    if (scopeKey === "none") {
      worksheetsRef.current = [];
      setWorksheets([]);
      markLoaded(gasUrl, "none");
      setLoading(false);
      return;
    }
    void fetchWorksheets(gasUrl);
  }, [gasUrl, scopeKey]);

  // TOP OF EVERY HOUR:
  // 00:00, 01:00, 02:00, ...
  useEffect(() => {
    let hourlyIntervalId:
      | number
      | undefined;

    const firstHourlyTimeoutId =
      window.setTimeout(() => {
        void fetchWorksheets(gasUrl);
        void fetchMetadata(gasUrl);

        hourlyIntervalId =
          window.setInterval(() => {
            void fetchWorksheets(gasUrl);
            void fetchMetadata(gasUrl);
          }, ONE_HOUR_MS);
      }, msUntilNextHour());

    return () => {
      window.clearTimeout(
        firstHourlyTimeoutId,
      );

      if (
        hourlyIntervalId !== undefined
      ) {
        window.clearInterval(
          hourlyIntervalId,
        );
      }
    };
  }, [gasUrl, fetchWorksheets, fetchMetadata]);

  // MOBILE / BACKGROUND RECOVERY:
  // Mobile browsers often pause timers while the tab/app is sleeping.
  // When the user returns, refresh if the local clock hour has changed.
  useEffect(() => {
    const refreshIfHourChanged = () => {
      if (
        document.visibilityState === "hidden"
      ) {
        return;
      }

      if (
        hasCrossedHourBoundary(
          lastUpdatedAtRef.current,
        )
      ) {
        void fetchWorksheets(gasUrl);
        void fetchMetadata(gasUrl);
      }
    };

    const handleVisibilityChange = () => {
      if (
        document.visibilityState === "visible"
      ) {
        refreshIfHourChanged();
      }
    };

    window.addEventListener(
      "focus",
      refreshIfHourChanged,
    );

    window.addEventListener(
      "pageshow",
      refreshIfHourChanged,
    );

    document.addEventListener(
      "visibilitychange",
      handleVisibilityChange,
    );

    return () => {
      window.removeEventListener(
        "focus",
        refreshIfHourChanged,
      );

      window.removeEventListener(
        "pageshow",
        refreshIfHourChanged,
      );

      document.removeEventListener(
        "visibilitychange",
        handleVisibilityChange,
      );
    };
  }, [gasUrl, fetchWorksheets, fetchMetadata]);

  const handleSaveGasUrl = (
    url: string,
  ) => {
    setGasUrl(url);

    localStorage.setItem(
      GAS_URL_STORAGE_KEY,
      url,
    );

    setTestResult(null);

    metadataRequestSequenceRef.current += 1; // Ignore old-source metadata responses.
    setMetadata(freeSearchMode ? null : readMetadataCache(url));
    const cachedForNewUrl = freeSearchMode ? readResourceCache(url) : readScopedCache(url, scopeKey);

    if (
      cachedForNewUrl &&
      cachedForNewUrl.data.length > 0
    ) {
      worksheetsRef.current =
        cachedForNewUrl.data;

      lastUpdatedAtRef.current =
        cachedForNewUrl.savedAt || null;

      setWorksheets(
        cachedForNewUrl.data,
      );
      markLoaded(url, scopeKey);
      setUsingCachedData(true);

      setLastUpdatedAt(
        cachedForNewUrl.savedAt || null,
      );

      setLoading(false);
    } else {
      worksheetsRef.current = [];
      lastUpdatedAtRef.current = null;

      setWorksheets([]);
      markLoaded(null, null);
      setUsingCachedData(false);
      setLastUpdatedAt(null);
      setLoading(scopeKey !== "none");
    }
  };

  const handleTestConnection =
    async (): Promise<boolean> => {
      setTesting(true);
      setTestResult(null);

      try {
        const queryParam =
          gasUrl
            ? `?url=${encodeURIComponent(gasUrl)}`
            : "";

        const response =
          await fetchWithTimeout(
            `/api/worksheets${queryParam}`,
          );

        if (!response.ok) {
          throw await describeApiHttpError(response, "Resource API");
        }

        const responseData =
          await parseJsonResponse(response);

        if (
          responseData.success === true &&
          responseData.source === "gas"
        ) {
          const count =
            Array.isArray(
              responseData.data,
            )
              ? responseData.data.length
              : 0;

          setTestResult({
            success: true,
            message:
              `Connected successfully! Loaded ${count} resources live from your Google Sheet.`,
          });

          return true;
        }

        throw new Error(
          typeof responseData.error === "string"
            ? responseData.error
            : "Apps Script did not respond with valid resource data.",
        );
      } catch (err: unknown) {
        const message =
          err instanceof Error
            ? err.message
            : "Connection failed. Please check the Web App URL and permissions.";

        setTestResult({
          success: false,
          message,
        });

        return false;
      } finally {
        setTesting(false);
      }
    };

  /**
   * V3.2 — "Kelas Anak Saya" state.
   *
   * Any valid class selected from the existing Browse-by-Program /
   * Resource Finder is also remembered locally. This keeps the stable V2
   * navigation compatible with the new family profile instead of creating
   * two competing notions of an active class.
   */
  const applyClassPreferences = (
    next: ClassPreferences,
  ) => {
    setSavedClasses(next.savedClasses);
    setSelectedClass(next.activeClass);
  };

  const activateAndRememberClass = (
    className: string,
    scrollToResources = false,
  ) => {
    const normalizedClass =
      String(className ?? "").trim();

    if (!normalizedClass) {
      setSelectedClass(undefined);
      return;
    }

    const next = activateClassPreference(
      {
        savedClasses,
        ...(selectedClass
          ? { activeClass: selectedClass }
          : {}),
      },
      normalizedClass,
    );

    applyClassPreferences(next);
    setActiveView("dashboard");

    if (scrollToResources) {
      window.setTimeout(() => {
        const section =
          document.getElementById(
            "worksheet-list-section",
          );

        if (section) {
          section.scrollIntoView({
            behavior: "smooth",
            block: "start",
          });
        }
      }, 80);
    }
  };

  const handleClassClick = (
    className: string,
  ) => {
    activateAndRememberClass(
      className,
      true,
    );
  };

  const handleClassFilterChange = (
    className: string,
  ) => {
    const normalizedClass =
      String(className ?? "").trim();

    if (!normalizedClass) {
      // Clearing the V2 class filter clears only the active class.
      // Saved family classes remain available as quick-switch chips.
      setSelectedClass(undefined);
      return;
    }

    activateAndRememberClass(
      normalizedClass,
      false,
    );
  };

  const handleAddMyClass = (
    className: string,
  ) => {
    const next = addClassPreference(
      {
        savedClasses,
        ...(selectedClass
          ? { activeClass: selectedClass }
          : {}),
      },
      className,
      true,
    );

    applyClassPreferences(next);
  };

  const handleActivateMyClass = (
    className: string,
  ) => {
    activateAndRememberClass(
      className,
      true,
    );
  };

  const handleRemoveMyClass = (
    className: string,
  ) => {
    const next = removeClassPreference(
      {
        savedClasses,
        ...(selectedClass
          ? { activeClass: selectedClass }
          : {}),
      },
      className,
    );

    applyClassPreferences(next);
  };

  const handleViewChange = (
    view: string,
  ) => {
    if (view === "settings") {
      setActiveView("settings");
      return;
    }

    setActiveView("dashboard");
  };

  const requiresClassSelection =
    !historyMode &&
    activeView === "dashboard" &&
    shouldShowClassSelectionGate(
      selectedClass,
    );

  const handleGuidedClassSelect = (
    className: string,
  ) => {
    activateAndRememberClass(
      className,
      false,
    );
  };

  // Never render rows from a different class/year/semester while a new
  // request is pending. Shared-grade entries still come from the new scope.
  const displayedWorksheets = loadedScopeKey === scopeKey && loadedSource === gasUrl ? worksheets : [];
  const currentScopeIsLoaded = loadedScopeKey === scopeKey && loadedSource === gasUrl;

  // V3.5.4: Free Search is its own full-page tab. It does not render
  // family class selection, never reads the main learning filters, and
  // never writes the family preference state or its current class.
  if (freeSearchMode) {
    return (
      <div id="neo-ilma-free-search-root" className="min-h-screen bg-slate-50 font-sans text-slate-800 antialiased">
        <div className="border-b border-violet-100 bg-white px-4 py-4 shadow-xs sm:px-6">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
            <div>
              <div className="font-display text-base font-black tracking-tight text-blue-800">NEO ILMA</div>
              <div className="text-[11px] font-semibold text-slate-500">Bank Sumber Belajar · AL-WILDAN 10 JAKARTA</div>
            </div>
            <span className="rounded-full bg-violet-100 px-3 py-1.5 text-[11px] font-black text-violet-800">Pencarian Bebas</span>
          </div>
        </div>
        <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          {error && (
            <div role="alert" className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
              Data belum berhasil disinkronkan: {error}
              <button type="button" onClick={() => void fetchWorksheets(gasUrl, { manual: true, showErrorWithCachedData: true })}
                className="ml-3 font-black text-blue-700 underline">Coba lagi</button>
              <a href="/api/health" target="_blank" rel="noopener noreferrer" className="ml-3 font-black text-blue-700 underline">Cek status API</a>
            </div>
          )}
          <DataFreshnessBar lastUpdatedAt={lastUpdatedAt} isRefreshing={refreshing} usingCachedData={usingCachedData} />
          {loading && !currentScopeIsLoaded ? (
            <div className="rounded-2xl border border-slate-200 bg-white px-6 py-20 text-center text-sm font-semibold text-slate-600">
              Memuat bank materi untuk Pencarian Bebas...
            </div>
          ) : (
            <FreeSearchExplorer worksheets={displayedWorksheets} />
          )}
        </main>
        <footer className="mt-16 border-t border-slate-200 bg-white py-7 text-center text-[11px] text-slate-500">
          © 2026 Istiqomah&apos;s House of Harmony Team x AL-WILDAN ISLAMIC SCHOOL 10 JAKARTA.
        </footer>
      </div>
    );
  }

  // Historical mode is a separate, URL-addressable view. It does not render
  // the family class dialog or main Subject Home and never writes the URL's
  // class/subject/year into the family preferences.
  if (historyMode) {
    return (
      <div id="neo-ilma-history-root" className="min-h-screen bg-slate-50 font-sans text-slate-800 antialiased">
        <div className="border-b border-indigo-100 bg-white px-4 py-4 shadow-xs sm:px-6">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
            <div>
              <div className="font-display text-base font-black tracking-tight text-blue-800">NEO ILMA</div>
              <div className="text-[11px] font-semibold text-slate-500">Bank Sumber Belajar · AL-WILDAN 10 JAKARTA</div>
            </div>
            <span className="rounded-full bg-indigo-50 px-3 py-1.5 text-[11px] font-black text-indigo-700">Materi Historis</span>
          </div>
        </div>
        <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          {error && (
            <div role="alert" className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
              Data belum berhasil disinkronkan: {error}
              <button type="button" onClick={() => void fetchWorksheets(gasUrl, { manual: true, showErrorWithCachedData: true })}
                className="ml-3 font-black text-blue-700 underline">Coba lagi</button>
              <a href="/api/health" target="_blank" rel="noopener noreferrer" className="ml-3 font-black text-blue-700 underline">Cek status API</a>
            </div>
          )}
          <DataFreshnessBar lastUpdatedAt={lastUpdatedAt} isRefreshing={refreshing} usingCachedData={usingCachedData} />
          {/* Keep explorer mounted during period fetches so its selected
              subject, query, filters and scroll state aren't lost. */}
          <HistoricalExplorer
            worksheets={displayedWorksheets}
            metadata={metadata}
            isLoading={loading && !currentScopeIsLoaded}
            onPeriodChange={setHistoryPeriod}
          />
        </main>
        <footer className="mt-16 border-t border-slate-200 bg-white py-7 text-center text-[11px] text-slate-500">
          © 2026 Istiqomah&apos;s House of Harmony Team x AL-WILDAN ISLAMIC SCHOOL 10 JAKARTA.
        </footer>
      </div>
    );
  }

  return (
    <div
      id="neo-ilma-root"
      className="min-h-screen bg-slate-50 font-sans text-slate-800 antialiased selection:bg-blue-100 selection:text-blue-900"
    >
      <ClassSelectionDialog
        open={requiresClassSelection && !submissionGateOpen}
        savedClasses={savedClasses}
        onSelectClass={handleGuidedClassSelect}
        onOpenSubmission={() => setSubmissionGateOpen(true)}
      />

      <SubmissionPortalDialog
        open={submissionGateOpen}
        onClose={() => setSubmissionGateOpen(false)}
      />

      <Header
        activeView={activeView}
        onViewChange={handleViewChange}
        gasConfigured={Boolean(gasUrl)}
        onRefresh={() => {
          void fetchMetadata(gasUrl, true);
          void fetchWorksheets(gasUrl, { manual: true, showErrorWithCachedData: true });
        }}
        isRefreshing={refreshing}
      />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {error && (
          <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-900 shadow-2xs backdrop-blur-xs sm:text-sm">
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />

              <div className="space-y-1">
                <p className="font-bold">
                  Notice
                </p>

                <p className="font-medium leading-relaxed text-amber-800">
                  {error}
                </p>

                <button
                  onClick={() =>
                    fetchWorksheets(
                      gasUrl,
                      {
                        manual: true,
                        showErrorWithCachedData: true,
                      },
                    )
                  }
                  className="flex cursor-pointer items-center gap-1.5 pt-1 text-xs font-extrabold text-blue-700 transition-colors hover:text-blue-900"
                >
                  <RefreshCw className="h-3 w-3" />
                  Retry
                </button>
                <a href="/api/health" target="_blank" rel="noopener noreferrer"
                  className="inline-block pt-1 text-xs font-extrabold text-blue-700 underline hover:text-blue-900">
                  Cek status API
                </a>
              </div>
            </div>
          </div>
        )}

        {loading && !currentScopeIsLoaded ? (
          <div className="flex flex-col items-center justify-center gap-4 py-24">
            <div className="relative">
              <div className="h-12 w-12 animate-spin rounded-full border-4 border-slate-200 border-t-blue-600" />

              <div className="absolute inset-0 flex items-center justify-center font-display text-xs font-bold text-blue-600">
                Ω
              </div>
            </div>

            <p className="animate-pulse text-xs font-bold uppercase tracking-wider text-slate-500">
              Loading learning resources...
            </p>
          </div>
        ) : (
          <div className="space-y-8">
            {activeView ===
              "dashboard" && (
              <div className="space-y-8">
                <DataFreshnessBar
                  lastUpdatedAt={
                    lastUpdatedAt
                  }
                  isRefreshing={
                    refreshing
                  }
                  usingCachedData={usingCachedData}
                />

                <MyClassesPanel
                  savedClasses={savedClasses}
                  activeClass={selectedClass}
                  onAddClass={handleAddMyClass}
                  onActivateClass={handleActivateMyClass}
                  onRemoveClass={handleRemoveMyClass}
                />

                <div className="border-t border-slate-200/60 pt-6">
                  {selectedClass ? (
                    <WorksheetList
                      worksheets={displayedWorksheets}
                      metadata={metadata}
                      selectedGrade={
                        selectedClass
                      }
                      onGradeChange={
                        handleClassFilterChange
                      }
                    />
                  ) : (
                    <ClassRequiredState />
                  )}
                </div>

                <DashboardStats
                  worksheets={displayedWorksheets}
                  metadata={metadata}
                  selectedClass={
                    selectedClass
                  }
                  onGradeClick={
                    handleClassClick
                  }
                />
              </div>
            )}

            {activeView ===
              "settings" && (
              <SettingsPanel
                gasUrl={gasUrl}
                onSaveGasUrl={
                  handleSaveGasUrl
                }
                onTestConnection={
                  handleTestConnection
                }
                testing={testing}
                testResult={
                  testResult
                }
              />
            )}
          </div>
        )}

        {/* Secondary, staff-only route after the parent learning journey. */}
        {activeView === "dashboard" && (
          <div className="mt-8">
            <TeacherSubmissionShortcut onOpen={() => setSubmissionGateOpen(true)} />
          </div>
        )}
      </main>

      <footer className="mt-20 border-t border-slate-200 bg-white py-10 text-center text-xs text-slate-400">
        <div className="mx-auto max-w-7xl space-y-3 px-4 sm:px-6 lg:px-8">
          <p className="font-display font-bold text-slate-700">
            NEO ILMA &bull; Learning Resources Bank
          </p>

          <p className="mx-auto max-w-md text-[11px] leading-relaxed">
            Created to facilitate teachers, students, and parents in accessing worksheets and learning materials anywhere and anytime.
          </p>

          <p className="text-[10px] text-slate-300">
            &copy; 2026 Istiqomah&apos;s House of Harmony Team x AL-WILDAN ISLAMIC SCHOOL 10 JAKARTA. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}