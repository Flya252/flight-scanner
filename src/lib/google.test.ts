import { describe, it, expect } from 'vitest';
import { cachedGoogle, exploreWindow, findStopovers, OutOfSearches, searchEverywhere, searchFlights } from './google';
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
    const r = await searchEverywhere({ origins: ['BNE', 'OOL'], departDate: '2027-02-01', today }, g);
    expect(calls.explore.map((c) => [c.origin, c.outboundDate])).toEqual([['BNE', '2027-02-01'], ['OOL', '2027-02-01']]);
    expect(r.map((f) => [f.origin, f.destination, f.price])).toEqual([['OOL', 'SYD', 90], ['BNE', 'MEL', 150]]);
  });

  it('drops trips with stops when direct only', async () => {
    const { g } = fakeGoogle({ explore: () => [hit('SIN', 400, '2027-02-01', { stops: 1 }), hit('SYD', 100, '2027-02-01', { stops: 0 })] });
    const r = await searchEverywhere({ origins: ['BNE'], departDate: '2027-02-01', directOnly: true, today }, g);
    expect(r.map((f) => f.destination)).toEqual(['SYD']);
  });
});

describe('exploreWindow', () => {
  it('uses the month for 30 days and keeps only trips inside the window', async () => {
    const { g, calls } = fakeGoogle({ explore: () => [hit('SYD', 100, '2027-01-20'), hit('PER', 90, '2027-02-15')] });
    const r = await exploreWindow({ origins: ['BNE'], days: 30, today }, g);
    expect(calls.explore[0].month).toBe(1);
    expect(r.map((d) => d.destination)).toEqual(['SYD']);
  });

  it('asks about each day for short windows, and each month for up to two months', async () => {
    const a = fakeGoogle();
    await exploreWindow({ origins: ['BNE'], days: 3, today }, a.g);
    expect(a.calls.explore.map((c) => c.outboundDate)).toEqual(['2027-01-01', '2027-01-02', '2027-01-03']);
    const b = fakeGoogle();
    await exploreWindow({ origins: ['BNE'], days: 45, today }, b.g);
    expect(b.calls.explore.map((c) => c.month)).toEqual([1, 2]);
    await expect(exploreWindow({ origins: ['BNE'], days: 0, today }, b.g)).rejects.toBeInstanceOf(InputError);
  });

  it('uses the next six months for 60 and 90 days', async () => {
    const { g, calls } = fakeGoogle();
    await exploreWindow({ origins: ['BNE'], days: 90, today }, g);
    expect(calls.explore[0].month).toBe(0);
  });

  it('only allows 1 to 180 days', async () => {
    const { g } = fakeGoogle();
    await expect(exploreWindow({ origins: ['BNE'], days: 181, today }, g)).rejects.toBeInstanceOf(InputError);
  });
});

describe('findStopovers', () => {
  it('prices the first flight with one explore search and live-checks the cheapest few hubs', async () => {
    const { g, calls } = fakeGoogle({
      explore: () => [hit('SIN', 300, '2027-02-01'), hit('DXB', 600, '2027-02-01'), hit('KUL', 250, '2027-02-01'), hit('BKK', 280, '2027-02-01'), hit('SYD', 80, '2027-02-01')],
      flights: (p) => [fare(p.origins[0], 'LHR', p.departDate, p.origins[0] === 'KUL' ? 700 : 500)],
    });
    const r = await findStopovers({ origin: 'BNE', destination: 'LHR', departDate: '2027-02-01', arriveBy: '2027-02-10', minNights: 3, maxNights: 5, today }, g);
    expect(calls.explore).toHaveLength(1);
    expect(calls.flights).toHaveLength(3);
    expect(calls.flights[0].departDate).toBe('2027-02-04');
    expect(r.options.map((o) => [o.hub, o.total, o.nights])).toEqual([['BKK', 780, 3], ['SIN', 800, 3], ['KUL', 950, 3]]);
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
    const { g, calls } = fakeGoogle({ explore: () => [] });
    let t = 0;
    const c = cachedGoogle(g, 1000, () => t);
    await c.explore({ origin: 'BNE', month: 0 });
    await c.explore({ origin: 'BNE', month: 0 });
    t = 2000;
    await c.explore({ origin: 'BNE', month: 0 });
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
