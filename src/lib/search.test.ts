import { describe, it, expect } from 'vitest';
import { multiSearch } from './search';
import type { FareOption, FareProvider, FareQuery } from './types';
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
