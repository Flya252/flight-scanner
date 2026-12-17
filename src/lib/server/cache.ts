import type { FareOption, FareProvider, FareQuery } from '../types';

const DEFAULT_TTL_MS = 30 * 60 * 1000;
const MAX_ENTRIES = 500;

/** In-memory TTL cache around a provider. Per-instance only; good enough for a personal app. */
export function cachedProvider(inner: FareProvider, ttlMs = DEFAULT_TTL_MS, now: () => number = Date.now): FareProvider {
  const store = new Map<string, { at: number; value: Promise<FareOption[]> }>();
  return {
    async pricesForDates(q: FareQuery) {
      const key = JSON.stringify([q.origin, q.destination, q.departMonthOrDate, q.returnMonthOrDate, q.oneWay, q.direct, q.limit]);
      const hit = store.get(key);
      if (hit && now() - hit.at <= ttlMs) return hit.value;
      const value = inner.pricesForDates(q);
      store.set(key, { at: now(), value });
      if (store.size > MAX_ENTRIES) store.delete(store.keys().next().value!);
      try {
        return await value;
      } catch (e) {
        store.delete(key);
        throw e;
      }
    },
  };
}
