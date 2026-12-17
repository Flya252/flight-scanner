import { HUBS } from '@/data/hubs';
import { distanceKm } from '../airports';
import { aviasalesSearchUrl } from '../affiliate';
import type { FareOption, FareProvider, FareQuery } from '../types';

/** Deterministic made-up fares, used when DEMO_DATA=1 or no Travelpayouts token is set. */
const DEMO_DESTS = ['SYD', 'MEL', 'ADL', 'PER', 'CNS', 'HBA', 'AKL', 'NAN', 'DPS', 'SIN', 'BKK', 'HKG', 'NRT', 'LAX', 'DXB', 'LHR', ...HUBS];
const AIRLINES = ['QF', 'VA', 'JQ', 'SQ', 'EK', 'TG', 'NZ'];

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

function faresFor(origin: string, dest: string, monthOrDate: string, ret?: string): FareOption[] {
  const out: FareOption[] = [];
  const month = monthOrDate.slice(0, 7);
  const exactDay = monthOrDate.length === 10 ? Number(monthOrDate.slice(8, 10)) : undefined;
  const base = 50 + Math.round((distanceKm(origin, dest) ?? 1500) * 0.08) + (hash(origin + dest) % 120);
  const days = exactDay ? [exactDay, exactDay] : [];
  if (!exactDay) for (let d = 1; d <= 28; d += 1 + (hash(origin + dest + month) % 3)) days.push(d);
  for (const [i, day] of days.entries()) {
    const h = hash(`${origin}${dest}${month}${day}${i}`);
    const retDay = ret ? (ret.length === 10 ? ret : `${ret}-${String(1 + (h % 28)).padStart(2, '0')}`) : undefined;
    const date = `${month}-${String(day).padStart(2, '0')}`;
    const airline = AIRLINES[h % AIRLINES.length];
    out.push({
      id: `demo|${origin}|${dest}|${date}|${retDay ?? ''}|${airline}|${i}`,
      source: 'cached',
      origin,
      destination: dest,
      returnAt: retDay ? `${retDay}T18:00:00+10:00` : undefined,
      departAt: `${date}T${String(6 + (h % 14)).padStart(2, '0')}:00:00+10:00`,
      price: Math.round(base * (0.8 + (h % 50) / 100) * (retDay ? 1.8 : 1)),
      airline,
      flightNumber: String(100 + (h % 900)),
      stops: h % 3 === 0 ? 1 : 0,
      durationMin: Math.round(((distanceKm(origin, dest) ?? 1500) / 800) * 60 + 30 + (h % 3 === 0 ? 120 : 0)),
      bookingUrl: aviasalesSearchUrl(origin, date, dest, retDay),
    });
  }
  return out;
}

export const demoProvider: FareProvider = {
  async pricesForDates(q: FareQuery) {
    const dests = q.destination ? [q.destination] : DEMO_DESTS.filter((d) => d !== q.origin);
    let fares = dests.flatMap((d) => faresFor(q.origin, d, q.departMonthOrDate, q.returnMonthOrDate));
    if (!q.destination) {
      // origin-only queries return a few fares per destination, like the real API
      fares = fares.filter((f) => hash(f.id) % 4 === 0);
    }
    if (q.direct) fares = fares.filter((f) => f.stops === 0);
    return fares.sort((a, b) => a.price - b.price).slice(0, q.limit ?? 100);
  },
};
