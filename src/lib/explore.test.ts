import { describe, it, expect } from 'vitest';
import { explore } from './explore';
import { fare, fakeProvider } from './testing';
import { InputError } from './types';

describe('explore', () => {
  const fares = [
    fare('BNE', 'SIN', '2026-12-20', 400),
    fare('BNE', 'SIN', '2027-01-05', 350),
    fare('BNE', 'NAN', '2027-01-10', 300),
    fare('BNE', 'TYO', '2027-01-20', 200), // outside 30-day window from 17 Dec
    fare('OOL', 'SIN', '2026-12-28', 330),
    fare('BNE', 'MEL', '2026-12-10', 50), // before today
  ];

  it('queries every month in the window with origin only', async () => {
    const { p, calls } = fakeProvider(fares);
    await explore({ origins: ['BNE'], days: 30, today: '2026-12-17' }, p);
    expect(calls.map((c) => c.departMonthOrDate).sort()).toEqual(['2026-12', '2027-01']);
    expect(calls.every((c) => c.destination === undefined)).toBe(true);
  });

  it('keeps the cheapest fare per destination inside the window, across origins', async () => {
    const { p } = fakeProvider(fares);
    const r = await explore({ origins: ['BNE', 'OOL'], days: 30, today: '2026-12-17' }, p);
    expect(r.destinations.map((d) => [d.destination, d.cheapest.price, d.fareCount])).toEqual([
      ['NAN', 300, 1],
      ['SIN', 330, 3],
    ]);
  });

  it('does not list an origin as a destination', async () => {
    const { p } = fakeProvider([fare('BNE', 'OOL', '2026-12-20', 80), fare('OOL', 'BNE', '2026-12-20', 70)]);
    const r = await explore({ origins: ['BNE', 'OOL'], days: 30, today: '2026-12-17' }, p);
    expect(r.destinations).toEqual([]);
  });

  it('only allows 30, 60 or 90 days', async () => {
    const { p } = fakeProvider(fares);
    await expect(explore({ origins: ['BNE'], days: 45 as 30, today: '2026-12-17' }, p)).rejects.toThrow(InputError);
  });
});
