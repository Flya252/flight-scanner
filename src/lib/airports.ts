import raw from '@/data/airports.json';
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

export function getAirport(code: string): Airport | undefined {
  return BY_IATA.get(code.toUpperCase());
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
