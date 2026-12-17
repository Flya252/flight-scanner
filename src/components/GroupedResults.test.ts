import { describe, expect, it } from 'vitest';
import { groupByPlace } from './GroupedResults';
import { fare } from '@/lib/testing';

describe('groupByPlace', () => {
  it('groups by country then city, keeping list order', () => {
    const list = [
      fare('BNE', 'SYD', '2027-02-01', 80),
      fare('BNE', 'DPS', '2027-02-01', 200, { destCity: 'Bali', destCountry: 'Indonesia' }),
      fare('BNE', 'MEL', '2027-02-01', 120),
      fare('BNE', 'SYD', '2027-02-01', 130, { id: 'x' }),
    ];
    const places = { SYD: { city: 'Sydney', country: 'Australia', name: '' }, MEL: { city: 'Melbourne', country: 'Australia', name: '' } };
    const g = groupByPlace(list, places);
    expect(g.map((c) => c.country)).toEqual(['Australia', 'Indonesia']);
    expect(g[0].cities.map((c) => [c.city, c.fares.length])).toEqual([['Sydney', 2], ['Melbourne', 1]]);
    expect(g[1].cities[0].city).toBe('Bali');
  });
});
