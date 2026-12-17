import { addDays, isIsoDate, localDate, monthsBetween } from './dates';
import { MAX_AIRPORTS_PER_SIDE, mapLimit } from './search';
import type { FareOption, FareProvider, PairError } from './types';
import { InputError } from './types';

export const EXPLORE_WINDOWS = [30, 60, 90] as const;
export type ExploreDays = (typeof EXPLORE_WINDOWS)[number];

export type ExploreParams = { origins: string[]; days: ExploreDays; today: string; directOnly?: boolean };
export type ExploreDestination = { destination: string; cheapest: FareOption; fareCount: number };
export type ExploreResult = { destinations: ExploreDestination[]; errors: PairError[] };

export async function explore(p: ExploreParams, provider: FareProvider): Promise<ExploreResult> {
  if (!p.origins.length) throw new InputError('Add at least one From airport.');
  if (p.origins.length > MAX_AIRPORTS_PER_SIDE)
    throw new InputError(`Use at most ${MAX_AIRPORTS_PER_SIDE} From airports.`);
  if (!EXPLORE_WINDOWS.includes(p.days)) throw new InputError('Explore window must be 30, 60 or 90 days.');
  if (!isIsoDate(p.today)) throw new InputError('Bad start date.');

  const end = addDays(p.today, p.days);
  const jobs = p.origins.flatMap((o) => monthsBetween(p.today, end).map((m) => ({ o, m })));
  const errors = new Map<string, string>();

  const chunks = await mapLimit(jobs, 6, async ({ o, m }) => {
    try {
      return await provider.pricesForDates({
        origin: o,
        departMonthOrDate: m,
        oneWay: true,
        direct: p.directOnly,
        limit: 1000,
      });
    } catch (e) {
      errors.set(o, e instanceof Error ? e.message : String(e));
      return [];
    }
  });

  const origins = new Set(p.origins);
  const byDest = new Map<string, ExploreDestination>();
  for (const f of chunks.flat()) {
    const d = localDate(f.departAt);
    if (d < p.today || d > end) continue;
    if (origins.has(f.destination)) continue;
    if (p.directOnly && f.stops > 0) continue;
    const cur = byDest.get(f.destination);
    if (!cur) byDest.set(f.destination, { destination: f.destination, cheapest: f, fareCount: 1 });
    else {
      cur.fareCount++;
      if (f.price < cur.cheapest.price) cur.cheapest = f;
    }
  }

  return {
    destinations: [...byDest.values()].sort((a, b) => a.cheapest.price - b.cheapest.price),
    errors: [...errors].map(([pair, message]) => ({ pair, message })),
  };
}
