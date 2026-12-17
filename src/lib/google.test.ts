import { describe, it, expect } from 'vitest';
import { WORLD_AREAS, cachedGoogle, exploreWindow, findStopovers, OutOfSearches, searchEverywhere, searchFlights } from './google';
import { InputError } from './types';
import { fakeGoogle, fare, hit } from './testing';

const today = '2027-01-01';

describe('searchFlights', () => {
  it('makes one Google Flights search covering every airport, cities expanded', async () => {
    const { g, calls } = fakeGoogle({ flights: () => [fare('LHR', 'JFK', '2027-02-01', 500), fare('LGW', 'EWR', '2027-02-01', 400)] });
    const r = await searchFlights({ origins: ['LON'], destinations: ['NYC'], departDate: '2027-02-01', today }, g);
    expect(calls.flights).toHaveLength(1);
    expect(calls.flights[0].origins).toContain('LHR');
    expect(calls.flights[0].destination).toBe('EWR,JFK,LGA');
    expect(r.map((f) => f.price)).toEqual([400, 500]);
  });

  it('retries with just the main airport when a whole-city search finds nothing', async () => {
    const { g, calls } = fakeGoogle({ flights: (p) => (p.destination === 'MEL' ? [fare('SYD', 'MEL', '2027-02-01', 99)] : []) });
    const r = await searchFlights({ origins: ['SYD'], destinations: ['MEL'], departDate: '2027-02-01', today }, g);
    expect(calls.flights.map((c) => c.destination)).toEqual(['AVV,MEB,MEL', 'MEL']);
    expect(r.map((f) => f.price)).toEqual([99]);
  });

  it('searches the day either side when flexible, skipping past days', async () => {
    const { g, calls } = fakeGoogle();
    await searchFlights({ origins: ['BNE'], destinations: ['SYD'], departDate: '2027-01-01', flexDays: 1, today }, g);
    expect(calls.flights.map((c) => c.departDate)).toEqual(['2027-01-01', '2027-01-02']);
  });

  it('stops when the free searches are used up', async () => {
    const { g, calls } = fakeGoogle({ left: 0 });
    await expect(searchFlights({ origins: ['BNE'], destinations: ['SYD'], departDate: '2027-02-01', today }, g)).rejects.toBeInstanceOf(OutOfSearches);
    expect(calls.flights).toHaveLength(0);
  });

  it('rejects past dates and wide flexibility', async () => {
    const { g } = fakeGoogle();
    await expect(searchFlights({ origins: ['BNE'], destinations: ['SYD'], departDate: '2026-12-01', today }, g)).rejects.toBeInstanceOf(InputError);
    await expect(searchFlights({ origins: ['BNE'], destinations: ['SYD'], departDate: '2027-02-01', flexDays: 3, today }, g)).rejects.toBeInstanceOf(InputError);
  });
});

describe('searchEverywhere', () => {
  it('uses Google explore per origin and keeps the cheapest per destination', async () => {
    const { g, calls } = fakeGoogle({
      explore: (p) => (p.origin === 'BNE' ? [hit('SYD', 120, '2027-02-01'), hit('MEL', 150, '2027-02-01')] : [hit('SYD', 90, '2027-02-01'), hit('BNE', 50, '2027-02-01')]),
    });
    const r = await searchEverywhere({ origins: ['BNE', 'OOL'], departDate: '2027-02-01', today, reach: 'near' }, g);
    expect(calls.explore.map((c) => [c.origin, c.outboundDate])).toEqual([['BNE', '2027-02-01'], ['OOL', '2027-02-01']]);
    expect(r.map((f) => [f.origin, f.destination, f.price])).toEqual([['OOL', 'SYD', 90], ['BNE', 'MEL', 150]]);
  });

  it('asks once more per world region for the whole world (the default)', async () => {
    const { g, calls } = fakeGoogle({ explore: (p) => (p.area === '/m/02j9z' ? [hit('MAD', 900, '2027-02-01')] : [hit('SYD', 120, '2027-02-01')]) });
    const r = await searchEverywhere({ origins: ['BNE'], departDate: '2027-02-01', today }, g);
    expect(calls.explore.map((c) => c.area)).toEqual([undefined, ...WORLD_AREAS]);
    expect(r.map((f) => f.destination)).toEqual(['SYD', 'MAD']);
  });

  it('drops trips with stops when direct only', async () => {
    const { g } = fakeGoogle({ explore: () => [hit('SIN', 400, '2027-02-01', { stops: 1 }), hit('SYD', 100, '2027-02-01', { stops: 0 })] });
    const r = await searchEverywhere({ origins: ['BNE'], departDate: '2027-02-01', directOnly: true, today }, g);
    expect(r.map((f) => f.destination)).toEqual(['SYD']);
  });
});

describe('exploreWindow', () => {
  it('checks 3 dates across a window by default (quick) and keeps only trips inside it', async () => {
    const { g, calls } = fakeGoogle({ explore: () => [hit('SYD', 100, '2027-01-20'), hit('PER', 90, '2027-02-15')] });
    const r = await exploreWindow({ origins: ['BNE'], days: 30, today }, g);
    expect(calls.explore.map((c) => c.outboundDate)).toEqual(['2027-01-06', '2027-01-16', '2027-01-26']);
    expect(r.map((d) => d.destination)).toEqual(['SYD']);
  });

  it('checks 7 dates when thorough', async () => {
    const { g, calls } = fakeGoogle();
    await exploreWindow({ origins: ['BNE'], days: 30, today, depth: 'thorough' }, g);
    expect(calls.explore).toHaveLength(7);
  });

  it('asks about each day for windows no longer than the number of dates', async () => {
    const a = fakeGoogle();
    await exploreWindow({ origins: ['BNE'], days: 3, today }, a.g);
    expect(a.calls.explore.map((c) => c.outboundDate)).toEqual(['2027-01-01', '2027-01-02', '2027-01-03']);
    const b = fakeGoogle();
    await exploreWindow({ origins: ['BNE'], days: 5, today }, b.g);
    expect(b.calls.explore).toHaveLength(3);
    await expect(exploreWindow({ origins: ['BNE'], days: 0, today }, a.g)).rejects.toBeInstanceOf(InputError);
  });

  it('only allows 1 to 180 days', async () => {
    const { g } = fakeGoogle();
    await expect(exploreWindow({ origins: ['BNE'], days: 181, today }, g)).rejects.toBeInstanceOf(InputError);
  });
});

describe('findStopovers', () => {
  it('ranks hubs with one explore search, then prices both one-way flights for the cheapest two', async () => {
    const { g, calls } = fakeGoogle({
      explore: () => [hit('SIN', 300, '2027-02-01'), hit('DXB', 600, '2027-02-01'), hit('KUL', 250, '2027-02-01'), hit('BKK', 280, '2027-02-01'), hit('SYD', 80, '2027-02-01')],
      flights: (p) => [fare(p.origins[0], p.destination.split(',')[0], p.departDate, p.origins[0] === 'KUL' ? 700 : 300)],
    });
    const r = await findStopovers({ origin: 'BNE', destination: 'LHR', departDate: '2027-02-01', arriveBy: '2027-02-10', minNights: 3, maxNights: 5, today }, g);
    expect(calls.explore).toHaveLength(1);
    expect(calls.flights).toHaveLength(4);
    expect(r.options.map((o) => [o.hub, o.total, o.nights])).toEqual([['BKK', 600, 3], ['KUL', 1000, 3]]);
  });

  it('finds nothing when the stay would end after arrive-by', async () => {
    const { g, calls } = fakeGoogle({ explore: () => [hit('SIN', 300, '2027-02-01')] });
    const r = await findStopovers({ origin: 'BNE', destination: 'LHR', departDate: '2027-02-01', arriveBy: '2027-02-02', minNights: 3, maxNights: 5, today }, g);
    expect(r.options).toEqual([]);
    expect(calls.flights).toHaveLength(0);
  });
});

describe('cachedGoogle', () => {
  it('reuses the same search within the time limit', async () => {
    const { g, calls } = fakeGoogle({ explore: () => [hit('SYD', 99, '2027-01-05')] });
    let t = 0;
    const c = cachedGoogle(g, 1000, () => t);
    await c.explore({ origin: 'BNE', outboundDate: '2027-01-05' });
    await c.explore({ origin: 'BNE', outboundDate: '2027-01-05' });
    t = 2000;
    await c.explore({ origin: 'BNE', outboundDate: '2027-01-05' });
    expect(calls.explore).toHaveLength(2);
  });
});

describe('findStopovers fallback', () => {
  it('checks the most direct hubs with Google Flights when explore finds nothing', async () => {
    const { g, calls } = fakeGoogle({ explore: () => [], flights: (p) => [fare(p.origins[0], p.destination.split(',')[0], p.departDate, 100)] });
    const r = await findStopovers({ origin: 'MAD', destination: 'OTP', departDate: '2027-01-20', arriveBy: '2027-01-28', minNights: 2, maxNights: 4, today }, g);
    expect(calls.flights.length).toBeGreaterThan(0);
    expect(r.options.length).toBeGreaterThan(0);
    expect(r.options[0].total).toBe(200);
  });
});

describe('cachedGoogle shared store', () => {
  it('reuses an answer saved by an earlier server, and stops after the time limit', async () => {
    const saved = new Map<string, string>();
    const shared = { get: async (k: string) => saved.get(k) ?? null, put: async (k: string, v: string) => void saved.set(k, v) };
    let t = 0;
    const a = fakeGoogle({ flights: () => [fare('BNE', 'SYD', '2027-02-01', 99)] });
    await cachedGoogle(a.g, 6 * 3600_000, () => t, shared).flights({ origins: ['BNE'], destination: 'SYD', departDate: '2027-02-01' });
    const b = fakeGoogle();
    t = 5 * 3600_000;
    const r = await cachedGoogle(b.g, 6 * 3600_000, () => t, shared).flights({ origins: ['BNE'], destination: 'SYD', departDate: '2027-02-01' });
    expect(r[0].price).toBe(99);
    expect(b.calls.flights).toHaveLength(0);
    t = 7 * 3600_000;
    await cachedGoogle(b.g, 6 * 3600_000, () => t, shared).flights({ origins: ['BNE'], destination: 'SYD', departDate: '2027-02-01' });
    expect(b.calls.flights).toHaveLength(1);
  });
});
