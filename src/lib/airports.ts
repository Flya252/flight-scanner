import raw from '@/data/airports.json';
import rawCities from '@/data/cities.json';
import rawFlightable from '@/data/flightable.json';
import { InputError } from './types';

export type Airport = {
  iata: string;
  name: string;
  city: string;
  country: string;
  lat: number;
  lon: number;
};

const HOME_COUNTRY = 'Australia';

const AIRPORTS: Airport[] = (raw as [string, string, string, string, number, number][]).map(
  ([iata, name, city, country, lat, lon]) => ({ iata, name, city, country, lat, lon }),
);
const BY_IATA = new Map(AIRPORTS.map((a) => [a.iata, a]));

/** Cities with several airports (Travelpayouts city codes, e.g. LON = LHR, LGW, STN...). */
export type City = { code: string; name: string; country: string; airports: string[] };
const CITIES: City[] = (rawCities as [string, string, string, string[]][]).map(([code, name, country, airports]) => ({
  code, name, country, airports,
}));
const CITY_BY_CODE = new Map(CITIES.map((c) => [c.code, c]));
const CITY_OF_AIRPORT = new Map(CITIES.flatMap((c) => c.airports.map((a) => [a, c] as const)));
const FLIGHTABLE = new Set(rawFlightable as string[]);

export function getCity(code: string): City | undefined {
  return CITY_BY_CODE.get(code.toUpperCase());
}

/** Airports that make up a code: a city's airports, or the airport itself. */
export function airportsOf(code: string): string[] {
  return getCity(code)?.airports ?? [code.toUpperCase()];
}

/** An airport, or for a city-only code (e.g. LON) a stand-in placed at its first airport. */
export function getAirport(code: string): Airport | undefined {
  const c = code.toUpperCase();
  const a = BY_IATA.get(c);
  if (a) return a;
  const city = CITY_BY_CODE.get(c);
  const first = city && BY_IATA.get(city.airports[0]);
  return city && first ? { ...first, iata: c, name: 'All airports', city: city.name } : undefined;
}

/** "bne, ool ,BNE" -> ["BNE","OOL"]. Throws InputError on anything that isn't a 3-letter code. */
export function parseAirportList(input: string): string[] {
  const codes = input
    .split(/[\s,]+/)
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);
  if (codes.length === 0) throw new InputError('Enter at least one airport code.');
  for (const c of codes) {
    if (!/^[A-Z]{3}$/.test(c)) throw new InputError(`"${c}" isn't a valid 3-letter airport code.`);
  }
  return [...new Set(codes)];
}

export type Suggestion = { iata: string; name: string; city: string; country: string; kind: 'city' | 'airport'; airports?: string[] };

/**
 * Picker suggestions: a city with several airports comes first as one "all airports" choice,
 * with its airports listed under it. Small airfields without scheduled flights are left out.
 */
export function searchPlaces(text: string, limit = 8): Suggestion[] {
  const out: Suggestion[] = [];
  const seen = new Set<string>();
  for (const a of searchAirports(text, 40)) {
    if (out.length >= limit) break;
    if (FLIGHTABLE.size && !FLIGHTABLE.has(a.iata)) continue;
    const city = CITY_OF_AIRPORT.get(a.iata);
    if (city && !seen.has(`city:${city.code}`)) {
      seen.add(`city:${city.code}`);
      out.push({ iata: city.code, name: `All airports (${city.airports.join(', ')})`, city: city.name, country: city.country, kind: 'city', airports: city.airports });
      for (const code of city.airports) {
        const m = BY_IATA.get(code);
        if (!m || code === city.code || seen.has(code)) continue;
        seen.add(code);
        out.push({ iata: code, name: m.name, city: m.city, country: m.country, kind: 'airport' });
      }
      seen.add(city.code);
      continue;
    }
    if (seen.has(a.iata)) continue;
    seen.add(a.iata);
    out.push({ iata: a.iata, name: a.name, city: a.city, country: a.country, kind: 'airport' });
  }
  return out.slice(0, limit);
}

export function searchAirports(text: string, limit = 8): Airport[] {
  const q = text.trim().toLowerCase();
  if (!q) return [];
  const scored: { a: Airport; s: number }[] = [];
  for (const a of AIRPORTS) {
    let s = 0;
    if (a.iata.toLowerCase() === q) s = 100;
    else if (a.city.toLowerCase().startsWith(q)) s = 50;
    else if (a.name.toLowerCase().startsWith(q)) s = 30;
    else if (a.city.toLowerCase().includes(q) || a.name.toLowerCase().includes(q)) s = 10;
    if (!s) continue;
    if (a.country === HOME_COUNTRY) s += 5;
    if (/international/i.test(a.name)) s += 2;
    scored.push({ a, s });
  }
  scored.sort((x, y) => y.s - x.s || x.a.iata.localeCompare(y.a.iata));
  return scored.slice(0, limit).map((x) => x.a);
}

/** Great-circle distance in km, or undefined if either airport is unknown. */
export function distanceKm(a: string, b: string): number | undefined {
  const A = getAirport(a);
  const B = getAirport(b);
  if (!A || !B) return undefined;
  const rad = Math.PI / 180;
  const dLat = (B.lat - A.lat) * rad;
  const dLon = (B.lon - A.lon) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(A.lat * rad) * Math.cos(B.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

export type Place = { city: string; country: string; name: string };

/** City/country lookup for a set of codes, for showing names in the UI. */
export function placesFor(codes: Iterable<string>): Record<string, Place> {
  const out: Record<string, Place> = {};
  for (const c of codes) {
    const a = getAirport(c);
    if (a) out[c] = { city: a.city, country: a.country, name: a.name };
  }
  return out;
}
