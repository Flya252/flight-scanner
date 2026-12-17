import { addDays } from '../dates';
import type { BookingOption, FareOption, Layover, Leg } from '../types';
import { ProviderError } from './errors';

const SEARCH = 'https://serpapi.com/search.json';
const ACCOUNT = 'https://serpapi.com/account.json';

export type LiveParams = { origins: string[]; destination: string; departDate: string; returnDate?: string; directOnly?: boolean };

type Seg = {
  departure_airport: { id: string; time: string; name?: string };
  arrival_airport: { id: string; time: string; name?: string };
  airline: string;
  airline_logo?: string;
  flight_number?: string;
  duration?: number;
  airplane?: string;
  legroom?: string;
  travel_class?: string;
  overnight?: boolean;
};
type Itin = {
  flights: Seg[];
  layovers?: { duration?: number; name?: string; id: string; overnight?: boolean }[];
  total_duration?: number;
  price?: number;
  airline_logo?: string;
  booking_token?: string;
};
type Seller = {
  book_with?: string;
  airline?: boolean;
  airline_logos?: string[];
  price?: number;
  option_title?: string;
  extensions?: string[];
  baggage_prices?: string[];
  booking_request?: { url?: string; post_data?: string };
  booking_phone?: string;
};

const t = (s: string) => s.replace(' ', 'T');

function toLeg(f: Seg): Leg {
  return {
    from: f.departure_airport.id,
    fromName: f.departure_airport.name,
    to: f.arrival_airport.id,
    toName: f.arrival_airport.name,
    departAt: t(f.departure_airport.time),
    arriveAt: t(f.arrival_airport.time),
    airline: f.airline,
    airlineLogo: f.airline_logo,
    flightNumber: f.flight_number,
    airplane: f.airplane,
    durationMin: f.duration,
    legroom: f.legroom,
    travelClass: f.travel_class,
    overnight: f.overnight,
  };
}

/** A Google Flights link for exactly this trip: one way unless there is a return date. */
export function googleFlightsLink(from: string, to: string, depart: string, ret?: string) {
  const q = ret ? `Flights from ${from} to ${to} on ${depart} returning ${ret}` : `One way flights from ${from} to ${to} on ${depart}`;
  return `https://www.google.com/travel/flights?hl=en&gl=au&curr=AUD&q=${encodeURIComponent(q)}`;
}

/** Google's ways of saying nothing was found: shown as an empty result, not an error. */
const NO_RESULTS = /hasn't returned any results|empty results|no results/i;

export function buildLiveUrl(p: LiveParams, apiKey: string): string {
  const u = new URL(SEARCH);
  const q = u.searchParams;
  q.set('engine', 'google_flights');
  q.set('departure_id', p.origins.join(','));
  q.set('arrival_id', p.destination);
  q.set('outbound_date', p.departDate);
  if (p.returnDate) {
    q.set('type', '1');
    q.set('return_date', p.returnDate);
  } else q.set('type', '2');
  if (p.directOnly) q.set('stops', '1');
  q.set('currency', 'AUD');
  q.set('gl', 'au');
  q.set('hl', 'en');
  q.set('api_key', apiKey);
  return u.toString();
}

export async function liveCheck(p: LiveParams, apiKey: string, fetchFn: typeof fetch = fetch): Promise<FareOption[]> {
  const res = await fetchFn(buildLiveUrl(p, apiKey));
  const body = (await res.json().catch(() => ({}))) as {
    error?: string;
    best_flights?: Itin[];
    other_flights?: Itin[];
    search_metadata?: { google_flights_url?: string };
  };
  if (body.error && NO_RESULTS.test(body.error)) return [];
  if (!res.ok || body.error) throw new ProviderError(`Google Flights search failed: ${body.error ?? `HTTP ${res.status}`}`);
  return [...(body.best_flights ?? []), ...(body.other_flights ?? [])]
    .filter((it) => it.flights?.length && typeof it.price === 'number')
    .map((it, i) => {
      const first = it.flights[0];
      const last = it.flights[it.flights.length - 1];
      const departAt = t(first.departure_airport.time);
      return {
        id: `live|${i}|${first.departure_airport.id}|${last.arrival_airport.id}|${departAt}|${it.price}`,
        source: 'live' as const,
        origin: first.departure_airport.id,
        destination: last.arrival_airport.id,
        departAt,
        returnAt: p.returnDate,
        price: it.price!,
        airline: first.airline,
        flightNumber: first.flight_number,
        stops: it.flights.length - 1,
        durationMin: it.total_duration,
        bookingUrl: googleFlightsLink(first.departure_airport.id, last.arrival_airport.id, departAt.slice(0, 10), p.returnDate),
        airlineLogo: it.airline_logo ?? first.airline_logo,
        legs: it.flights.map(toLeg),
        layovers: (it.layovers ?? []).map((l): Layover => ({ airport: l.id, name: l.name, durationMin: l.duration, overnight: l.overnight })),
        bookingToken: p.returnDate ? undefined : it.booking_token,
      };
    });
}

/** Booking sites and prices for one live itinerary. Costs one SerpApi search. */
export async function bookingOptions(
  token: string,
  ctx: LiveParams,
  apiKey: string,
  fetchFn: typeof fetch = fetch,
): Promise<BookingOption[]> {
  const u = new URL(buildLiveUrl(ctx, apiKey));
  u.searchParams.set('booking_token', token);
  const res = await fetchFn(u.toString());
  const body = (await res.json().catch(() => ({}))) as {
    error?: string;
    booking_options?: { separate_tickets?: boolean; together?: Seller; departing?: Seller }[];
  };
  if (!res.ok || body.error) throw new ProviderError(`Couldn't load booking options: ${body.error ?? `HTTP ${res.status}`}`);
  return (body.booking_options ?? [])
    .map((o) => o.together ?? o.departing)
    .filter((s): s is Seller => !!s?.book_with && !!s.booking_request?.url)
    .map((s) => ({
      seller: s.book_with!,
      isAirline: !!s.airline,
      logos: s.airline_logos ?? [],
      price: s.price,
      title: s.option_title,
      features: s.extensions ?? [],
      baggage: s.baggage_prices ?? [],
      url: s.booking_request!.url!,
      postData: s.booking_request!.post_data || undefined,
      phone: s.booking_phone,
    }))
    .sort((a, b) => (a.price ?? 1e9) - (b.price ?? 1e9));
}

export type ExploreParams = {
  /** Airport code(s), comma separated. */
  origin: string;
  /** Exact outbound date. Google's explore only answers return trips on exact dates (Dec 2026). */
  outboundDate: string;
  /** Omit for one-way: we then ask for a return a week later and mark the hits as return prices. */
  returnDate?: string;
  /** How many times to ask when Google answers empty (default EXPLORE_ATTEMPTS). */
  tries?: number;
  /** Google region id (kgmid) to search, e.g. /m/02j9z for Europe. Omit for Google's default: places near the origin. */
  area?: string;
};

/** Days until the assumed return when explore is used for a one-way trip. */
export const EXPLORE_ASSUMED_STAY = 7;
/** Tries per explore request when Google answers empty (each try uses a search). */
export const EXPLORE_ATTEMPTS = 3;

/** One cheapest flight per destination, from Google Travel Explore. */
export type ExploreHit = {
  destination: string;
  city: string;
  country: string;
  price: number;
  departDate: string;
  returnDate?: string;
  airline?: string;
  airlineCode?: string;
  stops?: number;
  durationMin?: number;
  thumbnail?: string;
  link?: string;
  /** The price is for a return trip we assumed (the search was one-way). */
  assumedReturn?: boolean;
};

export function buildExploreUrl(p: ExploreParams, apiKey: string): string {
  const u = new URL(SEARCH);
  const q = u.searchParams;
  q.set('engine', 'google_travel_explore');
  q.set('departure_id', p.origin);
  // One-way explore returns nothing at all, so always ask for a return trip.
  q.set('type', '1');
  q.set('outbound_date', p.outboundDate);
  q.set('return_date', p.returnDate ?? addDays(p.outboundDate, EXPLORE_ASSUMED_STAY));
  if (p.area) q.set('arrival_area_id', p.area);
  q.set('currency', 'AUD');
  q.set('gl', 'au');
  q.set('hl', 'en');
  q.set('api_key', apiKey);
  return u.toString();
}

type ExploreDest = {
  name?: string;
  country?: string;
  thumbnail?: string;
  destination_airport?: { code?: string };
  start_date?: string;
  end_date?: string;
  flight_price?: number;
  flight_duration?: number;
  number_of_stops?: number;
  airline?: string;
  airline_code?: string;
  link?: string;
};

export async function exploreDestinations(p: ExploreParams, apiKey: string, fetchFn: typeof fetch = fetch): Promise<ExploreHit[]> {
  // Google's explore answers "empty" for about half of identical requests (Dec 2026), so try again
  // a couple of times, skipping SerpApi's saved copy of the empty answer.
  let body: { error?: string; destinations?: ExploreDest[] } = {};
  for (let attempt = 0; attempt < (p.tries ?? EXPLORE_ATTEMPTS); attempt++) {
    const url = new URL(buildExploreUrl(p, apiKey));
    if (attempt > 0) url.searchParams.set('no_cache', 'true');
    const res = await fetchFn(url.toString());
    body = (await res.json().catch(() => ({}))) as typeof body;
    if (body.error && NO_RESULTS.test(body.error)) continue;
    if (!res.ok || body.error) throw new ProviderError(`Google explore search failed: ${body.error ?? `HTTP ${res.status}`}`);
    break;
  }
  return (body.destinations ?? [])
    .filter((d) => d.destination_airport?.code && typeof d.flight_price === 'number' && d.start_date)
    .map((d) => ({
      destination: d.destination_airport!.code!,
      city: d.name ?? d.destination_airport!.code!,
      country: d.country ?? '',
      price: d.flight_price!,
      departDate: d.start_date!,
      returnDate: d.end_date,
      assumedReturn: !p.returnDate || undefined,
      airline: d.airline,
      airlineCode: d.airline_code,
      stops: d.number_of_stops,
      durationMin: d.flight_duration,
      thumbnail: d.thumbnail,
      link: d.link,
    }))
    .sort((a, b) => a.price - b.price);
}

export async function searchesLeft(apiKey: string, fetchFn: typeof fetch = fetch): Promise<number> {
  const u = new URL(ACCOUNT);
  u.searchParams.set('api_key', apiKey);
  const res = await fetchFn(u.toString());
  if (!res.ok) throw new ProviderError(`SerpApi account check failed: HTTP ${res.status}`);
  const body = (await res.json()) as { plan_searches_left?: number; total_searches_left?: number };
  return body.total_searches_left ?? body.plan_searches_left ?? 0;
}

export type Usage = { used: number; left: number; total: number };

/** This month's SerpApi searches: used, left and the plan's total. Free: the account API uses no search. */
export async function accountUsage(apiKey: string, fetchFn: typeof fetch = fetch): Promise<Usage> {
  const u = new URL(ACCOUNT);
  u.searchParams.set('api_key', apiKey);
  const res = await fetchFn(u.toString());
  if (!res.ok) throw new ProviderError(`SerpApi account check failed: HTTP ${res.status}`);
  const b = (await res.json()) as { this_month_usage?: number; searches_per_month?: number; plan_searches_left?: number; total_searches_left?: number };
  const left = b.total_searches_left ?? b.plan_searches_left ?? 0;
  const used = b.this_month_usage ?? 0;
  return { used, left, total: b.searches_per_month ?? used + left };
}
