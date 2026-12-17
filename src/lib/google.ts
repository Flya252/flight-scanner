import { HUBS } from '@/data/hubs';
import { airportsOf, distanceKm, getAirport, getCity } from './airports';
import { addDays, daysBetween, isIsoDate } from './dates';
import type { ExploreHit, ExploreParams, LiveParams } from './providers/serpapi';
import { googleFlightsLink } from './providers/serpapi';
import { exploreAsks, MAX_EXPLORE_DAYS, type ExploreDepth } from './exploreWindow';
import type { FareOption } from './types';
import { InputError } from './types';

/** Everything comes from Google (via SerpApi). Each call to flights/explore uses one free search. */
export type Google = {
  left(): Promise<number>;
  flights(p: LiveParams): Promise<FareOption[]>;
  explore(p: ExploreParams): Promise<ExploreHit[]>;
};

export class OutOfSearches extends Error {
  name = 'OutOfSearches';
  constructor() {
    super("You've used this month's free live searches. They come back when your SerpApi plan renews next month.");
  }
}

export const EVERYWHERE = 'everywhere';
export const MAX_AIRPORTS_PER_SIDE = 4;
export const MAX_FLEX_DAYS = 1;
/** Google Flights takes a handful of airports per side. */
const MAX_PER_SIDE = 7;

/** Somewhere to keep answers between visits (Cloudflare KV in production). */
export type SharedStore = {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, ttlSeconds: number): Promise<void>;
};

/** How long a search's answer is reused, so repeats don't use up searches. */
export const CACHE_HOURS = 6;

async function hashKey(s: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Same request within the time limit reuses the answer: first from this server's memory, then from
 * the shared store, which survives restarts. Failed searches are never kept.
 */
export function cachedGoogle(g: Google, ttlMs = CACHE_HOURS * 3600_000, now: () => number = Date.now, shared?: SharedStore): Google {
  const store = new Map<string, { at: number; value: Promise<unknown> }>();
  const fromShared = async <T>(key: string, run: () => Promise<T>): Promise<T> => {
    if (!shared) return run();
    const k = `v1:${await hashKey(key)}`;
    const saved = await shared.get(k).catch(() => null);
    if (saved) {
      const { at, value } = JSON.parse(saved) as { at: number; value: T };
      if (now() - at <= ttlMs) return value;
    }
    const value = await run();
    // Keep only real answers: an empty one may be Google having a bad moment.
    if (!Array.isArray(value) || value.length)
      await shared.put(k, JSON.stringify({ at: now(), value }), Math.max(60, Math.round(ttlMs / 1000))).catch(() => {});
    return value;
  };
  const memo = <T>(key: string, run: () => Promise<T>): Promise<T> => {
    const hit = store.get(key);
    if (hit && now() - hit.at <= ttlMs) return hit.value as Promise<T>;
    const value = fromShared(key, run);
    store.set(key, { at: now(), value });
    if (store.size > 300) store.delete(store.keys().next().value!);
    value.then((v) => Array.isArray(v) && !v.length && store.delete(key), () => store.delete(key));
    return value;
  };
  return {
    left: () => g.left(),
    flights: (p) => memo(`f${JSON.stringify(p)}`, () => g.flights(p)),
    explore: (p) => memo(`e${JSON.stringify(p)}`, () => g.explore(p)),
  };
}

async function needSearches(g: Google) {
  if ((await g.left()) <= 0) throw new OutOfSearches();
}

const expand = (codes: string[]) => [...new Set(codes.flatMap(airportsOf))].slice(0, MAX_PER_SIDE);
/** The airports typed, with a city-only code (e.g. LON) narrowed to its first airport. */
const main = (codes: string[]) => [...new Set(codes.map((c) => (getAirport(c) && !getAirport(c)!.name.startsWith('All airports') ? c.toUpperCase() : airportsOf(c)[0])))];

/**
 * Google returns nothing at all when one airport in a list is one it doesn't know (e.g. Melbourne's
 * Essendon, MEB). So when a whole-city search comes back empty, try again with just the main airports.
 */
async function flightsForCities(g: Google, typedFrom: string[], typedTo: string[], q: Omit<LiveParams, 'origins' | 'destination'>) {
  const origins = expand(typedFrom);
  const dests = expand(typedTo).filter((d) => !origins.includes(d));
  const found = await g.flights({ ...q, origins, destination: dests.join(',') });
  if (found.length) return found;
  const o2 = main(typedFrom);
  const d2 = main(typedTo).filter((d) => !o2.includes(d));
  if (!d2.length || (o2.join() === origins.join() && d2.join() === dests.join())) return found;
  return g.flights({ ...q, origins: o2, destination: d2.join(',') });
}

function checkAirports(list: string[], side: string) {
  if (!list.length) throw new InputError(`Add at least one ${side} airport.`);
  if (list.length > MAX_AIRPORTS_PER_SIDE) throw new InputError(`Use at most ${MAX_AIRPORTS_PER_SIDE} ${side} airports.`);
}

function checkDates(depart: string, ret: string | undefined, today: string) {
  if (!isIsoDate(depart)) throw new InputError('Departure date must be YYYY-MM-DD.');
  if (depart < today) throw new InputError('The departure date has passed.');
  if (ret !== undefined) {
    if (!isIsoDate(ret)) throw new InputError('Return date must be YYYY-MM-DD.');
    if (ret < depart) throw new InputError('Return date is before the departure date.');
  }
}

export type FlightSearch = {
  origins: string[];
  destinations: string[];
  departDate: string;
  returnDate?: string;
  flexDays?: number;
  directOnly?: boolean;
  today: string;
};

/** Google Flights for the date (and the day either side when flexible): one search per day. */
export async function searchFlights(p: FlightSearch, g: Google): Promise<FareOption[]> {
  checkAirports(p.origins, 'From');
  checkAirports(p.destinations, 'To');
  checkDates(p.departDate, p.returnDate, p.today);
  const flex = p.flexDays ?? 0;
  if (!Number.isInteger(flex) || flex < 0 || flex > MAX_FLEX_DAYS) throw new InputError('Flexible dates can be exact or ± 1 day.');
  const origins = expand(p.origins);
  const destination = expand(p.destinations).filter((d) => !origins.includes(d)).join(',');
  if (!destination) throw new InputError('From and To are the same.');
  await needSearches(g);

  const shifts = flex ? [-1, 0, 1] : [0];
  const days = shifts
    .map((s) => ({ d: addDays(p.departDate, s), r: p.returnDate ? addDays(p.returnDate, s) : undefined }))
    .filter(({ d }) => d >= p.today);
  const lists = await Promise.all(
    days.map(({ d, r }) => flightsForCities(g, p.origins, p.destinations, { departDate: d, returnDate: r, directOnly: p.directOnly })),
  );
  const seen = new Set<string>();
  return lists
    .flat()
    .filter((f) => (seen.has(f.id) ? false : (seen.add(f.id), true)))
    .sort((a, b) => a.price - b.price);
}

/** Explore hit -> a fare card. */
function hitToFare(h: ExploreHit, origin: string): FareOption {
  return {
    id: `explore|${origin}|${h.destination}|${h.departDate}|${h.price}`,
    source: 'live',
    origin,
    destination: h.destination,
    departAt: h.departDate,
    returnAt: h.returnDate,
    assumedReturn: h.assumedReturn,
    price: h.price,
    airline: h.airline ?? '',
    stops: h.stops ?? 0,
    durationMin: h.durationMin,
    bookingUrl: googleFlightsLink(origin, h.destination, h.departDate.slice(0, 10), h.returnDate?.slice(0, 10)),
    airlineLogo: h.airlineCode ? `https://www.gstatic.com/flights/airline_logos/70px/${h.airlineCode}.png` : undefined,
    destCity: h.city || undefined,
    destCountry: h.country || undefined,
    image: h.thumbnail || undefined,
  };
}

export type EverywhereReach = 'near' | 'world';
export type EverywhereSearch = { origins: string[]; departDate: string; returnDate?: string; directOnly?: boolean; today: string; reach?: EverywhereReach };

/**
 * Google's explore only lists places near the origin unless asked for a region, so "whole world"
 * asks once more per region (Google region ids, tested Dec 2026; the Middle East comes with Asia).
 */
export const WORLD_AREAS = ['/m/0j0k', '/m/02j9z', '/m/059g4', '/m/06n3y', '/m/0dg3n1'] as const;
/** Searches one Everywhere search asks for, per From airport (before retries). */
export const everywhereSearches = (reach: EverywhereReach = 'world') => (reach === 'world' ? 1 + WORLD_AREAS.length : 1);

/** To: Everywhere. Google explore per From airport (and per region for the whole world); cheapest per destination. */
export async function searchEverywhere(p: EverywhereSearch, g: Google): Promise<FareOption[]> {
  checkAirports(p.origins, 'From');
  checkDates(p.departDate, p.returnDate, p.today);
  await needSearches(g);
  const areas: (string | undefined)[] = p.reach === 'near' ? [undefined] : [undefined, ...WORLD_AREAS];
  const lists = await Promise.all(
    p.origins.flatMap((o) =>
      areas.map(async (area) =>
        (
          await g.explore({ origin: airportsOf(o).join(','), outboundDate: p.departDate, returnDate: p.returnDate, ...(area ? { area, tries: 2 } : {}) })
        ).map((h) => hitToFare(h, o)),
      ),
    ),
  );
  return cheapestPerDestination(lists.flat(), p.origins, p.directOnly);
}

function cheapestPerDestination(fares: FareOption[], origins: string[], directOnly?: boolean): FareOption[] {
  const from = new Set(origins.flatMap(airportsOf));
  const best = new Map<string, FareOption>();
  for (const f of fares) {
    if (from.has(f.destination) || (directOnly && f.stops > 0)) continue;
    const cur = best.get(f.destination);
    if (!cur || f.price < cur.price) best.set(f.destination, f);
  }
  return [...best.values()].sort((a, b) => a.price - b.price);
}

export const EXPLORE_WINDOWS = [30, 60, 90] as const;
export type ExploreDestination = { destination: string; cheapest: FareOption; fareCount: number };

/** Explore page: Google's cheapest one-way trips from each origin within the next `days` days (1-180). */
export async function exploreWindow(
  p: { origins: string[]; days: number; today: string; directOnly?: boolean; depth?: ExploreDepth },
  g: Google,
): Promise<ExploreDestination[]> {
  checkAirports(p.origins, 'From');
  if (!Number.isInteger(p.days) || p.days < 1 || p.days > MAX_EXPLORE_DAYS) throw new InputError(`Pick between 1 and ${MAX_EXPLORE_DAYS} days.`);
  await needSearches(g);
  const end = addDays(p.today, p.days);
  const asks = exploreAsks(p.days, p.today, p.depth);
  const lists = await Promise.all(
    p.origins.flatMap((o) => asks.map(async (a) => (await g.explore({ origin: airportsOf(o).join(','), ...a, tries: 2 })).map((h) => hitToFare(h, o)))),
  );
  const inWindow = lists.flat().filter((f) => f.departAt.slice(0, 10) >= p.today && f.departAt.slice(0, 10) <= end);
  return cheapestPerDestination(inWindow, p.origins, p.directOnly).map((f) => ({ destination: f.destination, cheapest: f, fareCount: 1 }));
}

/* ---------------- Stopover ---------------- */

export type StopoverParams = {
  origin: string;
  destination: string;
  departDate: string;
  arriveBy: string;
  minNights: number;
  maxNights: number;
  today: string;
};
export type StopoverOption = { hub: string; leg1: FareOption; leg2: FareOption; nights: number; total: number };
/** Hubs priced on Google Flights per stopover search (2 searches each, plus 1 explore). */
export const STOPOVER_LIVE_CHECKS = 2;
const cheapest = (l: FareOption[]) => (l.length ? l.reduce((a, b) => (b.price < a.price ? b : a)) : undefined);

/** Hubs roughly on the way (detour at most maxDetour x the direct distance), in priority order. */
export function candidateHubs(origin: string, destination: string, hubs: readonly string[] = HUBS, maxDetour = 1.25): string[] {
  const direct = distanceKm(origin, destination);
  if (!direct) return [];
  return hubs.filter((h) => {
    if (h === origin || h === destination) return false;
    const a = distanceKm(origin, h);
    const b = distanceKm(h, destination);
    return a !== undefined && b !== undefined && (a + b) / direct <= maxDetour;
  });
}

/** Hub a Google explore destination belongs to (airport code or the same city). */
function hubFor(code: string, hubs: string[]): string | undefined {
  if (hubs.includes(code)) return code;
  return hubs.find((h) => getCity(h)?.airports.includes(code) || airportsOf(h).includes(code) || getAirport(h)?.city === getAirport(code)?.city);
}

/**
 * 1 explore search from the origin on the leave date gives the first flight to every hub;
 * the cheapest few hubs then get a live Google Flights search for the second flight.
 */
export async function findStopovers(p: StopoverParams, g: Google): Promise<{ options: StopoverOption[]; hubsSearched: string[] }> {
  if (p.origin === p.destination) throw new InputError('From and To must be different.');
  if (!getAirport(p.origin) || !getAirport(p.destination)) throw new InputError('Unknown airport.');
  checkDates(p.departDate, undefined, p.today);
  if (!isIsoDate(p.arriveBy) || p.arriveBy < p.departDate) throw new InputError('Arrive-by date is before the leave date.');
  if (!Number.isInteger(p.minNights) || !Number.isInteger(p.maxNights) || p.minNights < 1 || p.minNights > p.maxNights)
    throw new InputError('Check the number of nights.');
  await needSearches(g);

  const hubs = candidateHubs(p.origin, p.destination);
  const firstLegs = (await g.explore({ origin: airportsOf(p.origin).join(','), outboundDate: p.departDate, tries: 2 }))
    .map((h) => ({ h, hub: hubFor(h.destination, hubs) }))
    .filter((x): x is { h: ExploreHit; hub: string } => !!x.hub);
  const bestPerHub = new Map<string, ExploreHit>();
  for (const { h, hub } of firstLegs) if (!bestPerHub.has(hub) || h.price < bestPerHub.get(hub)!.price) bestPerHub.set(hub, h);

  // Leave the hub after the fewest nights that still arrives by the arrive-by date.
  const leaveHub = addDays(p.departDate, p.minNights);
  if (leaveHub > p.arriveBy) return { options: [], hubsSearched: hubs };
  // Explore only gives return prices, so use it to rank the hubs, then price both one-way flights
  // on Google Flights for the cheapest few. If explore knows no hub, take the most direct ones.
  const byDetour = (h: string) => distanceKm(p.origin, h)! + distanceKm(h, p.destination)!;
  const ranked = bestPerHub.size
    ? [...bestPerHub].sort((a, b) => a[1].price - b[1].price).map(([hub]) => hub)
    : [...hubs].sort((a, b) => byDetour(a) - byDetour(b));
  const pick = ranked.slice(0, STOPOVER_LIVE_CHECKS);
  const found = await Promise.all(
    pick.map(async (hub) => {
      const [first, second] = await Promise.all([
        flightsForCities(g, [p.origin], [hub], { departDate: p.departDate }),
        flightsForCities(g, [hub], [p.destination], { departDate: leaveHub }),
      ]);
      const leg1 = cheapest(first);
      const leg2 = cheapest(second);
      if (!leg1 || !leg2) return undefined;
      return { hub, leg1, leg2, nights: daysBetween(p.departDate, leaveHub), total: leg1.price + leg2.price };
    }),
  );
  return { options: found.filter((o): o is StopoverOption => !!o).sort((a, b) => a.total - b.total), hubsSearched: pick };
}
