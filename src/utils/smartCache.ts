/**
 * NEO ILMA V3.6.3 — bounded, source-aware offline cache.
 * All keys are isolated by GAS URL, view, class, Academic Year, and Semester.
 * A fresh entry is reused within the same local hour. Stale-but-valid entries
 * are displayed immediately and refreshed in the background.
 */
export type CacheKind = "scoped" | "metadata" | "full";

export interface CacheStorage {
  readonly length: number;
  key(index: number): string | null;
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface CacheHit<T> {
  data: T;
  savedAt: number;
  fresh: boolean;
}

interface CacheRecord<T> {
  version: 1;
  kind: CacheKind;
  source: string;
  scope: string;
  savedAt: number;
  data: T;
}

const PREFIX = "neo_ilma_smart_v363:";
const INDEX_KEY = `${PREFIX}index`;
export const MAX_CACHE_ITEMS = 14;
// LocalStorage is often ~5 MiB per origin; budget ~3 MiB for NEO ILMA.
// UTF-16 accounting is deliberately conservative.
export const MAX_CACHE_CHARS = 1_600_000;
export const MAX_ENTRY_CHARS = 1_300_000;
const FRESH_DURATION_MS = 60 * 60 * 1000;
const MAX_STALE_MS: Record<CacheKind, number> = {
  scoped: 7 * 24 * 60 * 60 * 1000,
  // Preserve the all-time subject catalog longer than individual worksheets,
  // so offline Subject Home can still display historically known subjects.
  metadata: 14 * 24 * 60 * 60 * 1000,
  full: 3 * 24 * 60 * 60 * 1000,
};

type AccessIndex = Record<string, number>;

function getStorage(storage?: CacheStorage): CacheStorage | null {
  if (storage) return storage;
  try { return typeof localStorage === "undefined" ? null : localStorage; }
  catch { return null; }
}

export function smartCacheKey(kind: CacheKind, source: string, scope = "all"): string {
  return `${PREFIX}${kind}:${encodeURIComponent(source)}:${encodeURIComponent(scope)}`;
}

function listKeys(storage: CacheStorage): string[] {
  const keys: string[] = [];
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (key?.startsWith(PREFIX) && key !== INDEX_KEY) keys.push(key);
  }
  return keys;
}

function readAccessIndex(storage: CacheStorage): AccessIndex {
  try {
    const index = JSON.parse(storage.getItem(INDEX_KEY) || "{}") as unknown;
    return index && typeof index === "object" && !Array.isArray(index)
      ? index as AccessIndex : {};
  } catch { return {}; }
}

function saveAccessIndex(storage: CacheStorage, index: AccessIndex): void {
  try { storage.setItem(INDEX_KEY, JSON.stringify(index)); }
  catch { /* If quota is tight, cached payloads still work. */ }
}

function records(storage: CacheStorage): Array<{ key: string; chars: number; lastUsed: number; savedAt: number; kind: CacheKind }> {
  const index = readAccessIndex(storage);
  const found: ReturnType<typeof records> = [];
  for (const key of listKeys(storage)) {
    const raw = storage.getItem(key);
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw) as CacheRecord<unknown>;
      if (parsed.version !== 1 || !["scoped", "metadata", "full"].includes(parsed.kind) || !Number.isFinite(parsed.savedAt)) {
        storage.removeItem(key);
        continue;
      }
      found.push({ key, chars: raw.length, lastUsed: Number(index[key]) || parsed.savedAt, savedAt: parsed.savedAt, kind: parsed.kind });
    } catch { storage.removeItem(key); }
  }
  return found;
}

export function pruneSmartCache(now = Date.now(), storageArg?: CacheStorage, protectedKey?: string): void {
  const storage = getStorage(storageArg);
  if (!storage) return;
  const index = readAccessIndex(storage);
  let entries = records(storage);
  for (const item of entries) {
    if (item.key !== protectedKey && (item.savedAt > now + 60_000 || now - item.savedAt > MAX_STALE_MS[item.kind])) {
      storage.removeItem(item.key);
      delete index[item.key];
    }
  }
  entries = records(storage);
  let chars = entries.reduce((sum, item) => sum + item.chars, 0);
  entries.sort((a, b) => a.lastUsed - b.lastUsed);
  for (const item of entries) {
    if (chars <= MAX_CACHE_CHARS && entries.length <= MAX_CACHE_ITEMS) break;
    if (item.key === protectedKey) continue;
    storage.removeItem(item.key);
    chars -= item.chars;
    delete index[item.key];
    // Count remaining entries, not the fixed size of the original array.
    entries = entries.filter(entry => entry.key !== item.key);
  }
  const valid = new Set(listKeys(storage));
  for (const key of Object.keys(index)) if (!valid.has(key)) delete index[key];
  saveAccessIndex(storage, index);
}

function sameLocalHour(a: number, b: number): boolean {
  const x = new Date(a);
  const y = new Date(b);
  return x.getFullYear() === y.getFullYear() && x.getMonth() === y.getMonth()
    && x.getDate() === y.getDate() && x.getHours() === y.getHours();
}

export function isSmartCacheFresh(savedAt: number, now = Date.now()): boolean {
  return Number.isFinite(savedAt) && savedAt > 0 && savedAt <= now
    && now - savedAt < FRESH_DURATION_MS && sameLocalHour(savedAt, now);
}

export function readSmartCache<T>(kind: CacheKind, source: string, scope = "all", now = Date.now(), storageArg?: CacheStorage): CacheHit<T> | null {
  const storage = getStorage(storageArg);
  if (!storage) return null;
  const key = smartCacheKey(kind, source, scope);
  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    const entry = JSON.parse(raw) as CacheRecord<T>;
    if (entry.version !== 1 || entry.kind !== kind || entry.source !== source || entry.scope !== scope
      || !Number.isFinite(entry.savedAt) || entry.savedAt > now + 60_000
      || now - entry.savedAt > MAX_STALE_MS[kind]) {
      storage.removeItem(key);
      return null;
    }
    const index = readAccessIndex(storage);
    if (!index[key] || now - index[key] >= 60_000) {
      index[key] = now;
      saveAccessIndex(storage, index);
    }
    return { data: entry.data, savedAt: entry.savedAt, fresh: isSmartCacheFresh(entry.savedAt, now) };
  } catch {
    try { storage.removeItem(key); } catch { /* ignore storage failure */ }
    return null;
  }
}

export function writeSmartCache<T>(kind: CacheKind, source: string, scope: string, data: T, savedAt = Date.now(), storageArg?: CacheStorage): boolean {
  const storage = getStorage(storageArg);
  if (!storage) return false;
  const key = smartCacheKey(kind, source, scope);
  const serialized = JSON.stringify({ version: 1, kind, source, scope, savedAt, data } satisfies CacheRecord<T>);
  if (serialized.length > MAX_ENTRY_CHARS || serialized.length > MAX_CACHE_CHARS) return false;
  try {
    // First remove expired/old entries so large resources can still fit.
    pruneSmartCache(savedAt, storage);
    storage.setItem(key, serialized);
  } catch {
    // LocalStorage may already contain old V3.6.2 caches or other app data.
    // Evict only NEO ILMA smart entries, never preferences or arbitrary keys.
    for (const oldKey of listKeys(storage)) {
      if (oldKey === key) continue;
      try { storage.removeItem(oldKey); } catch { /* ignore */ }
    }
    try { storage.setItem(key, serialized); }
    catch { return false; }
  }
  const index = readAccessIndex(storage);
  index[key] = savedAt;
  saveAccessIndex(storage, index);
  pruneSmartCache(savedAt, storage, key);
  return storage.getItem(key) !== null;
}

/** Compatibility only: reads previous scoped entries without touching source preferences. */
export function readLegacyScopedCache<T>(source: string, scope: string, now = Date.now(), storageArg?: CacheStorage): CacheHit<T> | null {
  const storage = getStorage(storageArg);
  if (!storage) return null;
  try {
    const raw = storage.getItem(`neo_ilma_scoped_v362:${encodeURIComponent(source)}:${scope}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { gasUrl: string; savedAt: number; data: T };
    if (parsed.gasUrl !== source || !Number.isFinite(parsed.savedAt) || now - parsed.savedAt > MAX_STALE_MS.scoped) return null;
    return { data: parsed.data, savedAt: parsed.savedAt, fresh: false };
  } catch { return null; }
}

export function readLegacyMetadataCache<T>(source: string, storageArg?: CacheStorage): CacheHit<T> | null {
  const storage = getStorage(storageArg);
  if (!storage) return null;
  try {
    const raw = storage.getItem(`neo_ilma_metadata_v362:${encodeURIComponent(source)}`);
    if (!raw) return null;
    const data = JSON.parse(raw) as T;
    return { data, savedAt: 0, fresh: false };
  } catch { return null; }
}

export function readLegacyFullCache<T>(source: string, now = Date.now(), storageArg?: CacheStorage): CacheHit<T> | null {
  const storage = getStorage(storageArg);
  if (!storage) return null;
  for (const version of [5, 4, 3, 2, 1]) {
    try {
      const raw = storage.getItem(`neo_ilma_resource_cache_v${version}`);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as { gasUrl: string; savedAt: number; data: T };
      if (parsed.gasUrl === source && Number.isFinite(parsed.savedAt) && now - parsed.savedAt <= MAX_STALE_MS.full)
        return { data: parsed.data, savedAt: parsed.savedAt, fresh: false };
    } catch { /* try older cache */ }
  }
  return null;
}

export function removeLegacyCaches(kind: CacheKind, source: string, scope = "all", storageArg?: CacheStorage): void {
  const storage = getStorage(storageArg);
  if (!storage) return;
  try {
    if (kind === "scoped") storage.removeItem(`neo_ilma_scoped_v362:${encodeURIComponent(source)}:${scope}`);
    if (kind === "metadata") storage.removeItem(`neo_ilma_metadata_v362:${encodeURIComponent(source)}`);
    if (kind === "full") for (const version of [1, 2, 3, 4, 5]) {
      const key = `neo_ilma_resource_cache_v${version}`;
      const raw = storage.getItem(key);
      if (raw && JSON.parse(raw).gasUrl === source) storage.removeItem(key);
    }
  } catch { /* cleanup is best effort */ }
}
