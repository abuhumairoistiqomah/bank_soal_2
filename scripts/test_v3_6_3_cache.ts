import assert from "node:assert/strict";
import { readSmartCache, writeSmartCache, smartCacheKey, pruneSmartCache,
  MAX_CACHE_ITEMS, MAX_CACHE_CHARS, MAX_ENTRY_CHARS, isSmartCacheFresh,
  readLegacyScopedCache, readLegacyMetadataCache, readLegacyFullCache, removeLegacyCaches,
  type CacheStorage } from "../src/utils/smartCache";
import { createRequestDeduper } from "../src/utils/requestDeduper";

class MemoryStorage implements CacheStorage {
  private values = new Map<string, string>();
  constructor(private quota = Number.POSITIVE_INFINITY) {}
  get length() { return this.values.size; }
  key(index: number) { return [...this.values.keys()][index] ?? null; }
  getItem(key: string) { return this.values.get(key) ?? null; }
  setItem(key: string, value: string) {
    const sum = [...this.values.entries()].reduce((n, [k, v]) => n + (k === key ? 0 : v.length), value.length);
    if (sum > this.quota) throw new Error("QuotaExceededError");
    this.values.set(key, value);
  }
  removeItem(key: string) { this.values.delete(key); }
  allKeys() { return [...this.values.keys()]; }
  allSmartChars() { return [...this.values.entries()].filter(([key]) => key.startsWith("neo_ilma_smart_v363:") && !key.endsWith("index")).reduce((n, [, val]) => n + val.length, 0); }
}

let passed = 0;
function test(check: unknown, label: string) { assert.ok(check, label); passed++; console.log(`PASS ${label}`); }

async function main() {
  const now = new Date("2026-11-29T07:15:00+07:00").getTime();
  const storage = new MemoryStorage();
  const src = "https://script.google.com/macros/s/123/exec";
  const otherSrc = "https://script.google.com/macros/s/999/exec";
  const a = "parent|2 Inter|2026-2027|1";
  const b = "parent|3 Inter|2026-2027|1";
  test(smartCacheKey("scoped", src, a) !== smartCacheKey("scoped", src, b), "separate active classes have distinct cache keys");
  test(smartCacheKey("scoped", src, a) !== smartCacheKey("scoped", otherSrc, a), "GAS source URL is part of the cache key");
  test(smartCacheKey("metadata", src) !== smartCacheKey("full", src), "metadata and complete Free Search datasets cannot collide");
  test(writeSmartCache("scoped", src, a, [{ id: "Q-1" }], now, storage), "can store scoped worksheet cache");
  test(writeSmartCache("scoped", src, b, [], now, storage), "empty-but-loaded class results can be cached");
  test(readSmartCache<Array<{id: string}>>("scoped", src, a, now + 5000, storage)?.data[0].id === "Q-1", "read scoped resources without modifying contents");
  test(readSmartCache<unknown[]>("scoped", src, b, now + 5000, storage)?.data.length === 0, "cached empty class remains a valid hit");
  test(readSmartCache("scoped", otherSrc, a, now, storage) === null, "different source never reads prior source's resources");
  test(readSmartCache("full", src, a, now, storage) === null, "full dataset cannot be confused with contextual data");
  test(isSmartCacheFresh(now, now + 10 * 60_000), "cache fresh within the current local hour");
  const boundary = new Date("2026-11-29T07:59:00+07:00").getTime();
  test(!isSmartCacheFresh(boundary, boundary + 2 * 60_000), "crossing the local hour boundary triggers revalidation");
  test(!isSmartCacheFresh(now, now + 61 * 60_000), "cache older than 60 minutes is stale");
  const ttlStore = new MemoryStorage();
  writeSmartCache("metadata", src, "all", { version: 1 }, now, ttlStore);
  writeSmartCache("full", src, "all", [{ id: "Q-5" }], now, ttlStore);
  test(readSmartCache("metadata", src, "all", now + 8 * 24 * 3600_000, ttlStore) !== null, "historical subject metadata remains available offline longer than worksheets");
  test(readSmartCache("metadata", src, "all", now + 15 * 24 * 3600_000, ttlStore) === null, "metadata hard-expires after 14 days");
  test(readSmartCache("full", src, "all", now + 4 * 24 * 3600_000, ttlStore) === null, "full Free Search cache expires after 3 days");
  test(!readSmartCache("scoped", src, a, now + 8 * 24 * 3600_000, storage), "scoped cache hard-expires after 7 days");
  test(storage.getItem(smartCacheKey("scoped", src, a)) === null, "expired records are removed on read");

  const legacy = new MemoryStorage();
  legacy.setItem(`neo_ilma_scoped_v362:${encodeURIComponent(src)}:${a}`, JSON.stringify({ gasUrl: src, savedAt: now, data: [{ id: "old" }] }));
  legacy.setItem(`neo_ilma_metadata_v362:${encodeURIComponent(src)}`, JSON.stringify({ version: 1, totalResources: 5 }));
  legacy.setItem("neo_ilma_resource_cache_v5", JSON.stringify({ gasUrl: src, savedAt: now, data: [{ id: "oldfull" }] }));
  test(readLegacyScopedCache<{id:string}[]>(src, a, now + 1000, legacy)?.data[0].id === "old", "reads V3.6.2 class data as migration fallback");
  test(readLegacyMetadataCache<any>(src, legacy)?.data?.version === 1, "reads V3.6.2 metadata as migration fallback");
  test(readLegacyFullCache<any[]>(src, now + 1000, legacy)?.data[0].id === "oldfull", "reads older global cache for Free Search only");
  removeLegacyCaches("scoped", src, a, legacy);
  test(readLegacyScopedCache(src, a, now, legacy) === null, "successful cache migration can remove obsolete scoped entry");

  const many = new MemoryStorage();
  many.setItem("neo_ilma_family_classes_v1", "{\"activeClass\":\"2 Inter\"}");
  for (let i = 0; i < MAX_CACHE_ITEMS + 7; i++) {
    writeSmartCache("scoped", src, `parent|${i} Inter|2026-2027|1`, [{ id: i }], now + i, many);
  }
  const remaining = many.allKeys().filter(key => key.startsWith("neo_ilma_smart_v363:") && !key.endsWith("index"));
  test(remaining.length <= MAX_CACHE_ITEMS, "cache evicts oldest contexts when exceeding entry-count cap");
  test(many.getItem("neo_ilma_family_classes_v1") !== null, "cache pruning never erases Kelas Anak Saya preferences");
  test(many.getItem(smartCacheKey("scoped", src, `parent|${MAX_CACHE_ITEMS + 6} Inter|2026-2027|1`)) !== null, "newest cached class survives LRU cleanup");
  const large = new MemoryStorage();
  for (let i = 0; i < 10; i++) writeSmartCache("scoped", src, `large-${i}`, "x".repeat(220_000), now + i, large);
  test(large.allSmartChars() <= MAX_CACHE_CHARS, "aggregate cache payload respects size budget");
  test(!writeSmartCache("full", src, "all", "x".repeat(MAX_ENTRY_CHARS + 100), now, large), "oversized Free Search payload is not stored indefinitely");
  const tiny = new MemoryStorage(1500);
  tiny.setItem("family", "keep");
  test(writeSmartCache("metadata", src, "all", { version: 1, id: 1 }, now, tiny), "cache works with tight LocalStorage quotas");
  test(tiny.getItem("family") === "keep", "small storage quota does not erase unrelated data");
  pruneSmartCache(now + 8 * 24 * 3600_000, many);
  test(many.getItem("neo_ilma_family_classes_v1") !== null, "global expiration cleanup does not erase unrelated preferences");

  const coordinator = createRequestDeduper();
  let calls = 0;
  let complete!: (value: number) => void;
  const release = new Promise<number>(resolve => { complete = resolve; });
  const one = coordinator.run("GET /api/worksheets?class=2", () => { calls++; return release; });
  const two = coordinator.run("GET /api/worksheets?class=2", () => { calls++; return release; });
  test(one === two && coordinator.size() === 1, "identical concurrent requests share the exact same Promise");
  const three = coordinator.run("GET /api/worksheets?class=3", async () => 33);
  complete(22);
  test((await one) === 22 && (await two) === 22 && calls === 1, "same-scope requests execute network operation only once");
  test(await three === 33, "different context can fetch independently in parallel");
  await Promise.resolve();
  test(coordinator.size() === 0, "completed requests are removed from in-flight map");
  let failures = 0;
  await assert.rejects(coordinator.run("bad", async () => { failures++; throw new Error("offline"); }));
  test((await coordinator.run("bad", async () => 99)) === 99 && failures === 1, "failed requests do not poison later retries");

  console.log(`V3.6.3 smart cache: ${passed} PASS, 0 FAIL`);
}
main().catch(error => { console.error(error); process.exitCode = 1; });
