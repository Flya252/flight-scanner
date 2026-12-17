import { airportsOf } from './airports';
import type { FareOption } from './types';
import type { LiveParams } from './providers/serpapi';

export type LiveStatus =
  | { state: 'live'; searchesLeft: number }
  | { state: 'quota'; message: string }
  | { state: 'off'; message: string }
  | { state: 'error'; message: string };

export type LiveDeps = {
  /** Free monthly SerpApi searches left, or throws. */
  searchesLeft: () => Promise<number>;
  search: (p: LiveParams) => Promise<FareOption[]>;
};

/** One Google Flights request covering every From and To airport (cities expanded to their airports). */
/** Google Flights takes a handful of airports per side. */
const MAX_PER_SIDE = 7;

export function liveParamsFor(
  origins: string[],
  destinations: string[],
  departDate: string,
  returnDate?: string,
  directOnly?: boolean,
): LiveParams {
  return {
    origins: [...new Set(origins.flatMap(airportsOf))].slice(0, MAX_PER_SIDE),
    destination: [...new Set(destinations.flatMap(airportsOf))].slice(0, MAX_PER_SIDE).join(','),
    departDate,
    returnDate,
    directOnly,
  };
}

const TTL_MS = 30 * 60 * 1000;
const cache = new Map<string, { at: number; fares: FareOption[] }>();

/**
 * Live Google Flights prices for a search, never past the free monthly quota.
 * The same search within 30 minutes is served from memory, so reloads don't use up searches.
 */
export async function liveFares(
  p: LiveParams,
  deps: LiveDeps | null,
  now: () => number = Date.now,
): Promise<{ fares: FareOption[]; status: LiveStatus }> {
  if (!deps) return { fares: [], status: { state: 'off', message: 'Live prices are not set up.' } };
  const key = JSON.stringify(p);
  const hit = cache.get(key);
  if (hit && now() - hit.at <= TTL_MS) return { fares: hit.fares, status: { state: 'live', searchesLeft: -1 } };
  try {
    const left = await deps.searchesLeft();
    if (left <= 0)
      return { fares: [], status: { state: 'quota', message: 'The free live searches for this month are used up, so these are saved prices.' } };
    const fares = await deps.search(p);
    cache.set(key, { at: now(), fares });
    if (cache.size > 200) cache.delete(cache.keys().next().value!);
    return { fares, status: { state: 'live', searchesLeft: left - 1 } };
  } catch (e) {
    return { fares: [], status: { state: 'error', message: e instanceof Error ? e.message : String(e) } };
  }
}

/** Live results win for the dates they cover; saved prices fill in the other (flexible) days. */
export function mergeLive(live: FareOption[], cached: FareOption[], liveDates: string[]): FareOption[] {
  if (!live.length) return cached;
  const covered = new Set(liveDates);
  return [...live, ...cached.filter((f) => !covered.has(f.departAt.slice(0, 10)))].sort((a, b) => a.price - b.price);
}
