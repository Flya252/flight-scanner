import { HUBS } from '@/data/hubs';
import { airportsOf, distanceKm, getAirport, getCity } from './airports';
import { addDays, daysBetween, isIsoDate } from './dates';
import type { ExploreHit, ExploreParams, LiveParams } from './providers/serpapi';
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

/** Same request within 30 minutes reuses the answer, so reloads don't use up searches. */
export function cachedGoogle(g: Google, ttlMs = 30 * 60 * 1000, now: () => number = Date.now): Google {
  const store = new Map<string, { at: number; value: Promise<unknown> }>();
  const memo = <T>(key: string, run: () => Promise<T>): Promise<T> => {
    const hit = store.get(key);
    if (hit && now() - hit.at <= ttlMs) return hit.value as Promise<T>;
    const value = run();
    store.set(key, { at: now(), value });
    if (store.size > 300) store.delete(store.keys().next().value!);
    value.catch(() => store.delete(key));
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
    days.map(({ d, r }) => g.flights({ origins, destination, departDate: d, returnDate: r, directOnly: p.directOnly })),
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
    price: h.price,
    airline: h.airline ?? '',
    stops: h.stops ?? 0,
    durationMin: h.durationMin,
    bookingUrl: h.link ?? 'https://www.google.com/travel/explore',
  };
}

export type EverywhereSearch = { origins: string[]; departDate: string; returnDate?: string; directOnly?: boolean; today: string };

/** To: Everywhere. One Google explore search per From airport; cheapest per destination. */
export async function searchEverywhere(p: EverywhereSearch, g: Google): Promise<FareOption[]> {
  checkAirports(p.origins, 'From');
  checkDates(p.departDate, p.returnDate, p.today);
  await needSearches(g);
  const lists = await Promise.all(
    p.origins.map(async (o) =>
      (await g.explore({ origin: airportsOf(o).join(','), outboundDate: p.departDate, returnDate: p.returnDate })).map((h) => hitToFare(h, o)),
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
export type ExploreDays = (typeof EXPLORE_WINDOWS)[number];
export type ExploreDestination = { destination: string; cheapest: FareOption; fareCount: number };

/** Explore page: Google's cheapest one-way trips from each origin within the window. */
export async function exploreWindow(
  p: { origins: string[]; days: number; today: string; directOnly?: boolean },
  g: Google,
): Promise<ExploreDestination[]> {
  checkAirports(p.origins, 'From');
  if (!EXPLORE_WINDOWS.includes(p.days as ExploreDays)) throw new InputError('Explore window must be 30, 60 or 90 days.');
  await needSearches(g);
  const end = addDays(p.today, p.days);
  // 30 days: the month most of the window falls in. Longer: Google's "next six months".
  const month = p.days === 30 ? Number(addDays(p.today, 15).slice(5, 7)) : 0;
  const lists = await Promise.all(
    p.origins.map(async (o) => (await g.explore({ origin: airportsOf(o).join(','), month })).map((h) => hitToFare(h, o))),
  );
  const inWindow = lists.flat().filter((f) => f.departAt >= p.today && f.departAt <= end);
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
/** Second flights checked live per search (each uses one search). */
export const STOPOVER_LIVE_CHECKS = 3;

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
  const firstLegs = (await g.explore({ origin: airportsOf(p.origin).join(','), outboundDate: p.departDate }))
    .map((h) => ({ h, hub: hubFor(h.destination, hubs) }))
    .filter((x): x is { h: ExploreHit; hub: string } => !!x.hub);
  const bestPerHub = new Map<string, ExploreHit>();
  for (const { h, hub } of firstLegs) if (!bestPerHub.has(hub) || h.price < bestPerHub.get(hub)!.price) bestPerHub.set(hub, h);

  // Leave the hub after the fewest nights that still arrives by the arrive-by date.
  const leaveHub = addDays(p.departDate, p.minNights);
  if (leaveHub > p.arriveBy) return { options: [], hubsSearched: hubs };
  const top = [...bestPerHub].sort((a, b) => a[1].price - b[1].price).slice(0, STOPOVER_LIVE_CHECKS);
  const options = await Promise.all(
    top.map(async ([hub, h]) => {
      const second = await g.flights({ origins: airportsOf(h.destination), destination: airportsOf(p.destination).join(','), departDate: leaveHub });
      const leg2 = second[0] ? [...second].sort((a, b) => a.price - b.price)[0] : undefined;
      if (!leg2) return undefined;
      const leg1 = hitToFare(h, p.origin);
      const nights = daysBetween(p.departDate, leaveHub);
      return { hub, leg1, leg2, nights, total: leg1.price + leg2.price };
    }),
  );
  return {
    options: options.filter((o): o is StopoverOption => !!o).sort((a, b) => a.total - b.total),
    hubsSearched: [...bestPerHub.keys()],
  };
}
