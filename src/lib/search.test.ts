import { describe, it, expect } from 'vitest';
import { multiSearch, searchEverywhere } from './search';
import { InputError } from './types';
import { fare, fakeProvider } from './testing';

describe('multiSearch', () => {
  const fares = [
    fare('BNE', 'SYD', '2027-01-10', 120),
    fare('OOL', 'SYD', '2027-01-10', 95),
    fare('BNE', 'SYD', '2027-01-12', 60),
    fare('BNE', 'MEL', '2027-01-10', 150),
  ];

  it('merges several origins sorted by price', async () => {
    const { p } = fakeProvider(fares);
    const r = await multiSearch({ origins: ['BNE', 'OOL'], destinations: ['SYD'], departDate: '2027-01-10' }, p);
    expect(r.results.map((f) => f.price)).toEqual([95, 120]);
    expect(r.errors).toEqual([]);
  });

  it('keeps flexible dates inside the window', async () => {
    const { p } = fakeProvider(fares);
    const r = await multiSearch(
      { origins: ['BNE'], destinations: ['SYD'], departDate: '2027-01-10', flexDays: 2 },
      p,
    );
    expect(r.results.map((f) => f.price)).toEqual([60, 120]);
  });

  it('one failing pair does not sink the rest', async () => {
    const { p } = fakeProvider(fares, ['BNE-SYD']);
    const r = await multiSearch({ origins: ['BNE', 'OOL'], destinations: ['SYD'], departDate: '2027-01-10' }, p);
    expect(r.results.map((f) => f.origin)).toEqual(['OOL']);
    expect(r.errors).toHaveLength(1);
    expect(r.errors[0].pair).toBe('BNE-SYD');
  });

  it('queries both months when flex crosses a month boundary', async () => {
    const { p, calls } = fakeProvider(fares);
    await multiSearch({ origins: ['BNE'], destinations: ['SYD'], departDate: '2027-01-01', flexDays: 1 }, p);
    expect(calls.map((c) => c.departMonthOrDate).sort()).toEqual(['2026-12', '2027-01']);
  });

  it('rejects bad input', async () => {
    const { p } = fakeProvider(fares);
    const base = { origins: ['BNE'], destinations: ['SYD'], departDate: '2027-01-10' };
    await expect(multiSearch({ ...base, origins: ['A', 'B', 'C', 'D', 'E'] }, p)).rejects.toThrow(InputError);
    await expect(multiSearch({ ...base, departDate: '10/01/2027' }, p)).rejects.toThrow(InputError);
    await expect(multiSearch({ ...base, destinations: ['BNE'] }, p)).rejects.toThrow(InputError);
    await expect(multiSearch({ ...base, flexDays: 9 }, p)).rejects.toThrow(InputError);
    await expect(multiSearch({ ...base, returnDate: '2027-01-01' }, p)).rejects.toThrow(InputError);
  });
});

describe('multiSearch limits and exact dates', () => {
  it('uses exact dates when not flexible', async () => {
    const { p, calls } = fakeProvider([]);
    await multiSearch({ origins: ['BNE'], destinations: ['SYD'], departDate: '2027-01-10', returnDate: '2027-01-15' }, p);
    expect(calls[0]).toMatchObject({ departMonthOrDate: '2027-01-10', returnMonthOrDate: '2027-01-15', oneWay: false });
  });
  it('asks for many results on flexible round trips', async () => {
    const { p, calls } = fakeProvider([]);
    await multiSearch({ origins: ['BNE'], destinations: ['SYD'], departDate: '2027-01-10', returnDate: '2027-01-15', flexDays: 2 }, p);
    expect(calls[0].limit).toBe(1000);
  });
  it('refuses searches needing too many lookups', async () => {
    const { p } = fakeProvider([]);
    await expect(
      multiSearch(
        { origins: ['BNE', 'OOL', 'MCY', 'SYD'], destinations: ['MEL', 'ADL', 'PER', 'HBA'], departDate: '2027-01-31', returnDate: '2027-03-01', flexDays: 1 },
        p,
      ),
    ).rejects.toThrow(InputError);
  });
});

describe('searchEverywhere', () => {
  const fares = [
    fare('BNE', 'SYD', '2027-01-10', 120),
    fare('BNE', 'SYD', '2027-01-10', 90, { id: 'cheap-syd' }),
    fare('OOL', 'MEL', '2027-01-10', 70),
    fare('BNE', 'OOL', '2027-01-10', 50),
    fare('BNE', 'DPS', '2027-02-20', 200),
  ];

  it('keeps the cheapest fare per destination for the chosen date, origin-only lookups', async () => {
    const { p, calls } = fakeProvider(fares);
    const r = await searchEverywhere({ origins: ['BNE', 'OOL'], departDate: '2027-01-10' }, p);
    expect(r.results.map((f) => [f.destination, f.price])).toEqual([['MEL', 70], ['SYD', 90]]);
    expect(calls.every((c) => c.destination === undefined)).toBe(true);
  });

  it('looks up whole months around the date and ignores fares more than a week away', async () => {
    const { p, calls } = fakeProvider(fares);
    const r = await searchEverywhere({ origins: ['BNE'], departDate: '2027-01-30' }, p);
    expect(calls.map((c) => c.departMonthOrDate)).toEqual(['2027-01', '2027-02']);
    expect(r.results).toEqual([]);
  });

  it('prefers a fare inside the window, else the nearest date within a week', async () => {
    const { p } = fakeProvider([
      fare('MAD', 'FCO', '2027-01-10', 26),
      fare('MAD', 'LIS', '2027-01-13', 40),
      fare('MAD', 'LIS', '2027-01-15', 20),
      fare('MAD', 'CDG', '2027-01-11', 90),
      fare('MAD', 'CDG', '2027-01-16', 30),
    ]);
    const r = await searchEverywhere({ origins: ['MAD'], departDate: '2027-01-10' }, p);
    expect(r.results.map((f) => [f.destination, f.price])).toEqual([['FCO', 26], ['LIS', 40], ['CDG', 90]]);
  });

  it('rejects bad dates', async () => {
    const { p } = fakeProvider(fares);
    await expect(searchEverywhere({ origins: ['BNE'], departDate: 'soon' }, p)).rejects.toBeInstanceOf(InputError);
  });
});
