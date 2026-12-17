// Test helpers shared by unit tests.
import type { FareOption, FareProvider, FareQuery } from './types';

export function fare(origin: string, destination: string, date: string, price: number, extra: Partial<FareOption> = {}): FareOption {
  return {
    id: `${origin}|${destination}|${date}|${price}`,
    source: 'cached',
    origin,
    destination,
    departAt: `${date}T08:00:00+10:00`,
    price,
    airline: 'QF',
    stops: 0,
    bookingUrl: 'https://example.com',
    ...extra,
  };
}

export function fakeProvider(fares: FareOption[], fail: string[] = []) {
  const calls: FareQuery[] = [];
  const p: FareProvider = {
    async pricesForDates(q) {
      calls.push(q);
      if (fail.includes(`${q.origin}-${q.destination}`)) throw new Error('boom');
      return fares.filter(
        (f) =>
          f.origin === q.origin &&
          (!q.destination || f.destination === q.destination) &&
          f.departAt.startsWith(q.departMonthOrDate),
      );
    },
  };
  return { p, calls };
}

