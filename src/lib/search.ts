import { addDays, isIsoDate, localDate, monthsBetween } from './dates';
import type { FareOption, FareProvider, PairError } from './types';
import { InputError } from './types';

export const MAX_AIRPORTS_PER_SIDE = 4;
/** Value of the `to` search parameter meaning "anywhere". */
export const EVERYWHERE = 'everywhere';
export const MAX_FLEX_DAYS = 3;
/** Cloudflare's free plan allows 50 outgoing requests per page load; stay under it. */
export const MAX_LOOKUPS = 40;

export type SearchParams = {
  origins: string[];
  destinations: string[];
  departDate: string;
  returnDate?: string;
  flexDays?: number;
  directOnly?: boolean;
};

export type SearchResult = { results: FareOption[]; errors: PairError[] };

function validate(p: SearchParams) {
  if (!p.origins.length || !p.destinations.length) throw new InputError('Add at least one From and one To airport.');
  if (p.origins.length > MAX_AIRPORTS_PER_SIDE || p.destinations.length > MAX_AIRPORTS_PER_SIDE)
    throw new InputError(`Use at most ${MAX_AIRPORTS_PER_SIDE} airports on each side.`);
  if (!isIsoDate(p.departDate)) throw new InputError('Departure date must be YYYY-MM-DD.');
  if (p.returnDate !== undefined) {
    if (!isIsoDate(p.returnDate)) throw new InputError('Return date must be YYYY-MM-DD.');
    if (p.returnDate < p.departDate) throw new InputError('Return date is before the departure date.');
  }
  const flex = p.flexDays ?? 0;
  if (!Number.isInteger(flex) || flex < 0 || flex > MAX_FLEX_DAYS)
    throw new InputError(`Flexible days must be 0 to ${MAX_FLEX_DAYS}.`);
}

/** Run fn over items with at most `limit` in flight, keeping order. */
export async function mapLimit<T, R>(items: T[], limit: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (i < items.length) {
      const idx = i++;
      out[idx] = await fn(items[idx]);
    }
  });
  await Promise.all(workers);
  return out;
}

export async function multiSearch(p: SearchParams, provider: FareProvider): Promise<SearchResult> {
  validate(p);
  const flex = p.flexDays ?? 0;
  const from = addDays(p.departDate, -flex);
  const to = addDays(p.departDate, flex);
  const retFrom = p.returnDate ? addDays(p.returnDate, -flex) : undefined;
  const retTo = p.returnDate ? addDays(p.returnDate, flex) : undefined;

  const pairs = p.origins.flatMap((o) => p.destinations.filter((d) => d !== o).map((d) => [o, d] as const));
  if (!pairs.length) throw new InputError('From and To airports are the same.');

  // Exact dates when not flexible; otherwise whole months, filtered below.
  const departMonths = flex === 0 ? [p.departDate] : monthsBetween(from, to);
  const returnMonths: (string | undefined)[] =
    retFrom && retTo ? (flex === 0 ? [p.returnDate!] : monthsBetween(retFrom, retTo)) : [undefined];
  const jobs = pairs.flatMap(([o, d]) =>
    departMonths.flatMap((dm) => returnMonths.map((rm) => ({ o, d, dm, rm }))),
  );
  if (jobs.length > MAX_LOOKUPS)
    throw new InputError('That search is too big. Use fewer airports or turn off flexible dates.');

  const errors = new Map<string, string>();
  const chunks = await mapLimit(jobs, 6, async ({ o, d, dm, rm }) => {
    try {
      return await provider.pricesForDates({
        origin: o,
        destination: d,
        departMonthOrDate: dm,
        returnMonthOrDate: rm,
        oneWay: !rm,
        direct: p.directOnly,
        limit: flex === 0 ? 200 : 1000,
      });
    } catch (e) {
      errors.set(`${o}-${d}`, e instanceof Error ? e.message : String(e));
      return [];
    }
  });

  const seen = new Set<string>();
  const results = chunks
    .flat()
    .filter((f) => {
      const dd = localDate(f.departAt);
      if (dd < from || dd > to) return false;
      if (retFrom && retTo) {
        if (!f.returnAt) return false;
        const rd = localDate(f.returnAt);
        if (rd < retFrom || rd > retTo) return false;
      }
      if (p.directOnly && f.stops > 0) return false;
      if (seen.has(f.id)) return false;
      seen.add(f.id);
      return true;
    })
    .sort((a, b) => a.price - b.price);

  return { results, errors: [...errors].map(([pair, message]) => ({ pair, message })) };
}

export type EverywhereParams = Omit<SearchParams, 'destinations'>;

/** Everywhere looks this many days either side of the chosen date when nothing is closer. */
export const EVERYWHERE_REACH_DAYS = 7;

const dayDiff = (a: string, b: string) => Math.round((Date.parse(a) - Date.parse(b)) / 86_400_000);

/**
 * "To: Everywhere": origin-only lookups around the chosen dates. Cached prices are sparse on any
 * one day, so each destination gets its cheapest fare inside the user's flexible window, or failing
 * that the fare nearest the chosen date (up to a week away). Cheapest first.
 */
export async function searchEverywhere(p: EverywhereParams, provider: FareProvider): Promise<SearchResult> {
  validate({ ...p, destinations: ['ANY'] });
  const flex = p.flexDays ?? 0;
  const reach = Math.max(flex, EVERYWHERE_REACH_DAYS);
  const from = addDays(p.departDate, -reach);
  const to = addDays(p.departDate, reach);
  const retFrom = p.returnDate ? addDays(p.returnDate, -reach) : undefined;
  const retTo = p.returnDate ? addDays(p.returnDate, reach) : undefined;

  const departMonths = monthsBetween(from, to);
  const returnMonths: (string | undefined)[] = retFrom && retTo ? monthsBetween(retFrom, retTo) : [undefined];
  const jobs = p.origins.flatMap((o) => departMonths.flatMap((dm) => returnMonths.map((rm) => ({ o, dm, rm }))));
  if (jobs.length > MAX_LOOKUPS)
    throw new InputError('That search is too big. Use fewer airports or turn off flexible dates.');

  const errors = new Map<string, string>();
  const chunks = await mapLimit(jobs, 6, async ({ o, dm, rm }) => {
    try {
      return await provider.pricesForDates({
        origin: o,
        departMonthOrDate: dm,
        returnMonthOrDate: rm,
        oneWay: !rm,
        direct: p.directOnly,
        limit: 1000,
      });
    } catch (e) {
      errors.set(`${o}-anywhere`, e instanceof Error ? e.message : String(e));
      return [];
    }
  });

  // Distance from the user's window in days (0 = inside it), for departure and return together.
  const miss = (f: FareOption) => {
    const off = (d: string, want: string) => Math.max(0, Math.abs(dayDiff(d, want)) - flex);
    let m = off(localDate(f.departAt), p.departDate);
    if (p.returnDate && f.returnAt) m += off(localDate(f.returnAt), p.returnDate);
    return m;
  };

  const origins = new Set(p.origins);
  const best = new Map<string, { f: FareOption; m: number }>();
  for (const f of chunks.flat()) {
    if (origins.has(f.destination)) continue;
    const dd = localDate(f.departAt);
    if (dd < from || dd > to) continue;
    if (retFrom && retTo) {
      if (!f.returnAt) continue;
      const rd = localDate(f.returnAt);
      if (rd < retFrom || rd > retTo) continue;
    }
    if (p.directOnly && f.stops > 0) continue;
    const m = miss(f);
    const cur = best.get(f.destination);
    if (!cur || m < cur.m || (m === cur.m && f.price < cur.f.price)) best.set(f.destination, { f, m });
  }

  return {
    results: [...best.values()].map((b) => b.f).sort((a, b) => a.price - b.price),
    errors: [...errors].map(([pair, message]) => ({ pair, message })),
  };
}
