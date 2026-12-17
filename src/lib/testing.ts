// Test helpers shared by unit tests.
import type { Google } from './google';
import type { ExploreHit } from './providers/serpapi';
import type { FareOption } from './types';

export function fare(origin: string, destination: string, date: string, price: number, extra: Partial<FareOption> = {}): FareOption {
  return {
    id: `${origin}|${destination}|${date}|${price}`,
    source: 'live',
    origin,
    destination,
    departAt: `${date}T08:00`,
    price,
    airline: 'Qantas',
    stops: 0,
    bookingUrl: 'https://www.google.com/travel/flights',
    ...extra,
  };
}

export function hit(destination: string, price: number, departDate: string, extra: Partial<ExploreHit> = {}): ExploreHit {
  return { destination, city: destination, country: '', price, departDate, ...extra };
}

/** A fake Google that records calls. */
export function fakeGoogle(opts: { left?: number; flights?: (p: Parameters<Google['flights']>[0]) => FareOption[]; explore?: (p: Parameters<Google['explore']>[0]) => ExploreHit[] } = {}) {
  const calls = { flights: [] as Parameters<Google['flights']>[0][], explore: [] as Parameters<Google['explore']>[0][] };
  const g: Google = {
    left: async () => opts.left ?? 100,
    flights: async (p) => (calls.flights.push(p), opts.flights?.(p) ?? []),
    explore: async (p) => (calls.explore.push(p), opts.explore?.(p) ?? []),
  };
  return { g, calls };
}
