import { describe, it, expect } from 'vitest';
import { parseAirportList, getAirport, searchAirports, distanceKm } from './airports';
import { InputError } from './types';

describe('airports', () => {
  it('normalises a messy list', () => {
    expect(parseAirportList('bne, ool ,BNE')).toEqual(['BNE', 'OOL']);
  });
  it('rejects bad codes', () => {
    expect(() => parseAirportList('BN1')).toThrow(InputError);
    expect(() => parseAirportList(' , ')).toThrow(InputError);
  });
  it('looks up an airport', () => {
    expect(getAirport('BNE')?.city).toBe('Brisbane');
  });
  it('measures distance', () => {
    const d = distanceKm('BNE', 'SYD')!;
    expect(d).toBeGreaterThan(700);
    expect(d).toBeLessThan(800);
  });
  it('searches by city text', () => {
    expect(searchAirports('bris')[0].iata).toBe('BNE');
  });
});
