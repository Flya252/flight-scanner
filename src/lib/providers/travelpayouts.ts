import type { FareOption, FareProvider, FareQuery } from '../types';
import { ProviderError } from './errors';

export { ProviderError };

const BASE = 'https://api.travelpayouts.com/aviasales/v3/prices_for_dates';
const BOOKING_BASE = 'https://www.aviasales.com';

type TpFare = {
  origin: string;
  destination: string;
  origin_airport?: string;
  destination_airport?: string;
  price: number;
  airline: string;
  flight_number?: string | number;
  departure_at: string;
  return_at?: string;
  transfers?: number;
  duration?: number;
  duration_to?: number;
  link?: string;
};

export function buildPricesForDatesUrl(q: FareQuery, token: string): string {
  const u = new URL(BASE);
  const p = u.searchParams;
  p.set('origin', q.origin);
  if (q.destination) p.set('destination', q.destination);
  p.set('departure_at', q.departMonthOrDate);
  if (q.returnMonthOrDate) p.set('return_at', q.returnMonthOrDate);
  p.set('one_way', String(q.oneWay));
  p.set('direct', String(q.direct ?? false));
  p.set('currency', 'aud');
  p.set('market', 'au');
  p.set('sorting', 'price');
  p.set('limit', String(Math.min(q.limit ?? 100, 1000)));
  p.set('token', token);
  return u.toString();
}

function toFare(f: TpFare): FareOption {
  const origin = f.origin_airport || f.origin;
  const destination = f.destination_airport || f.destination;
  const flightNumber = f.flight_number != null && f.flight_number !== '' ? String(f.flight_number) : undefined;
  return {
    id: [origin, destination, f.departure_at, f.return_at || '', f.airline, flightNumber ?? ''].join('|'),
    source: 'cached',
    origin,
    destination,
    departAt: f.departure_at,
    returnAt: f.return_at || undefined,
    price: f.price,
    airline: f.airline,
    flightNumber,
    stops: f.transfers ?? 0,
    durationMin: f.duration_to || f.duration || undefined,
    bookingUrl: f.link ? BOOKING_BASE + f.link : `${BOOKING_BASE}/`,
  };
}

export function createTravelpayoutsProvider(token: string, fetchFn: typeof fetch = fetch): FareProvider {
  return {
    async pricesForDates(q) {
      const res = await fetchFn(buildPricesForDatesUrl(q, token), {
        headers: { 'Accept-Encoding': 'gzip, deflate' },
      });
      if (!res.ok) throw new ProviderError(`Travelpayouts returned HTTP ${res.status}`);
      const body = (await res.json()) as { success?: boolean; error?: string; data?: TpFare[] };
      if (body.success === false) throw new ProviderError(`Travelpayouts error: ${body.error ?? 'unknown'}`);
      return (body.data ?? []).map(toFare);
    },
  };
}
