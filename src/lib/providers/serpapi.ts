import type { FareOption } from '../types';
import { ProviderError } from './errors';

const SEARCH = 'https://serpapi.com/search.json';
const ACCOUNT = 'https://serpapi.com/account.json';

export type LiveParams = { origins: string[]; destination: string; departDate: string; returnDate?: string };

type Seg = {
  departure_airport: { id: string; time: string };
  arrival_airport: { id: string; time: string };
  airline: string;
  flight_number?: string;
  duration?: number;
};
type Itin = { flights: Seg[]; total_duration?: number; price?: number };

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
  if (!res.ok || body.error) throw new ProviderError(`Live price check failed: ${body.error ?? `HTTP ${res.status}`}`);
  const url = body.search_metadata?.google_flights_url ?? 'https://www.google.com/travel/flights';
  return [...(body.best_flights ?? []), ...(body.other_flights ?? [])]
    .filter((it) => it.flights?.length && typeof it.price === 'number')
    .map((it, i) => {
      const first = it.flights[0];
      const last = it.flights[it.flights.length - 1];
      const departAt = first.departure_airport.time.replace(' ', 'T');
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
        bookingUrl: url,
      };
    });
}

export async function searchesLeft(apiKey: string, fetchFn: typeof fetch = fetch): Promise<number> {
  const u = new URL(ACCOUNT);
  u.searchParams.set('api_key', apiKey);
  const res = await fetchFn(u.toString());
  if (!res.ok) throw new ProviderError(`SerpApi account check failed: HTTP ${res.status}`);
  const body = (await res.json()) as { plan_searches_left?: number; total_searches_left?: number };
  return body.total_searches_left ?? body.plan_searches_left ?? 0;
}
