/** Share a single pending network operation between identical requests. */
export function createRequestDeduper() {
  const pending = new Map<string, Promise<unknown>>();
  return {
    run<T>(key: string, task: () => Promise<T>): Promise<T> {
      const existing = pending.get(key);
      if (existing) return existing as Promise<T>;
      // Schedule task before registering to handle synchronous exceptions too.
      const promise = Promise.resolve().then(task);
      pending.set(key, promise);
      void promise.then(
        () => { if (pending.get(key) === promise) pending.delete(key); },
        () => { if (pending.get(key) === promise) pending.delete(key); },
      );
      return promise;
    },
    size(): number { return pending.size; },
  };
}

// Share in-flight requests even under React StrictMode remounts.
export const resourceRequestDeduper = createRequestDeduper();
