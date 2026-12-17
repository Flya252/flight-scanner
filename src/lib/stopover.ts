import { HUBS } from '@/data/hubs';
import { distanceKm, getAirport } from './airports';
import { addDays, daysBetween, isIsoDate, localDate, monthsBetween } from './dates';
import { mapLimit } from './search';
import type { FareOption, FareProvider, PairError } from './types';
import { InputError } from './types';

export const MAX_STOPOVER_FLEX = 7;
export const MAX_RESULTS = 15;
/** Each hub costs 2-4 lookups; Cloudflare's free plan allows 50 per page load. */
export const MAX_HUBS = 10;

export type StopoverParams = {
  origin: string;
  destination: string;
  departDate: string;
  arriveBy: string;
  flexDays: number;
  minNights: number;
  maxNights: number;
};
export type StopoverOption = { hub: string; leg1: FareOption; leg2: FareOption; nights: number; total: number };
export type StopoverResult = { options: StopoverOption[]; hubsSearched: string[]; errors: PairError[] };

/** Up to `max` hubs whose detour (origin->hub->destination vs direct) is at most maxDetour. */
export function candidateHubs(
  origin: string,
  destination: string,
  hubs: readonly string[] = HUBS,
  maxDetour = 1.2,
  max = MAX_HUBS,
): string[] {
  const direct = distanceKm(origin, destination);
  if (!direct) return [];
  // Keep the hub list's priority order; take the first `max` that are roughly on the way.
  return hubs
    .filter((h) => {
      if (h === origin || h === destination) return false;
      const a = distanceKm(origin, h);
      const b = distanceKm(h, destination);
      return a !== undefined && b !== undefined && (a + b) / direct <= maxDetour;
    })
    .slice(0, max);
}

function validate(p: StopoverParams) {
  for (const code of [p.origin, p.destination])
    if (!getAirport(code)) throw new InputError(`Unknown airport "${code}".`);
  if (p.origin === p.destination) throw new InputError('From and To must be different.');
  if (!isIsoDate(p.departDate) || !isIsoDate(p.arriveBy)) throw new InputError('Dates must be YYYY-MM-DD.');
  if (p.arriveBy < p.departDate) throw new InputError('Arrive-by date is before the departure date.');
  for (const n of [p.flexDays, p.minNights, p.maxNights])
    if (!Number.isInteger(n) || n < 0) throw new InputError('Days and nights must be whole numbers.');
  if (p.flexDays > MAX_STOPOVER_FLEX) throw new InputError(`Flexible days must be at most ${MAX_STOPOVER_FLEX}.`);
  if (p.minNights < 1) throw new InputError('Stopover must be at least 1 night.');
  if (p.minNights > p.maxNights) throw new InputError('Minimum nights is more than maximum nights.');
}

export async function findStopovers(
  p: StopoverParams,
  provider: FareProvider,
  hubs: readonly string[] = HUBS,
): Promise<StopoverResult> {
  validate(p);
  const hubList = candidateHubs(p.origin, p.destination, hubs);
  const leg1From = addDays(p.departDate, -p.flexDays);
  const leg1To = addDays(p.departDate, p.flexDays);
  const leg2From = addDays(leg1From, p.minNights);
  const leg2To = p.arriveBy; // the second flight must leave by the arrive-by date
  const errors = new Map<string, string>();

  const fetchLeg = async (o: string, d: string, from: string, to: string) => {
    if (from > to) return [];
    const chunks = await Promise.all(
      monthsBetween(from, to).map((m) =>
        provider
          .pricesForDates({ origin: o, destination: d, departMonthOrDate: m, oneWay: true, limit: 200 })
          .catch((e) => {
            errors.set(`${o}-${d}`, e instanceof Error ? e.message : String(e));
            return [] as FareOption[];
          }),
      ),
    );
    return chunks.flat().filter((f) => {
      const day = localDate(f.departAt);
      return day >= from && day <= to;
    });
  };

  const perHub = await mapLimit(hubList, 4, async (hub) => {
    const [leg1s, leg2s] = await Promise.all([
      fetchLeg(p.origin, hub, leg1From, leg1To),
      fetchLeg(hub, p.destination, leg2From, leg2To),
    ]);
    let best: StopoverOption | undefined;
    for (const leg1 of leg1s) {
      for (const leg2 of leg2s) {
        const nights = daysBetween(localDate(leg1.departAt), localDate(leg2.departAt));
        if (nights < p.minNights || nights > p.maxNights) continue;
        const total = leg1.price + leg2.price;
        if (!best || total < best.total) best = { hub, leg1, leg2, nights, total };
      }
    }
    return best;
  });

  const options = perHub
    .filter((o): o is StopoverOption => !!o)
    .sort((a, b) => a.total - b.total || a.hub.localeCompare(b.hub))
    .slice(0, MAX_RESULTS);
  return { options, hubsSearched: hubList, errors: [...errors].map(([pair, message]) => ({ pair, message })) };
}
