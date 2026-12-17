import { describe, it, expect } from 'vitest';
import { parseAirportList, getAirport, searchAirports, searchPlaces, distanceKm, airportsOf } from './airports';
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
  it('offers a city with several airports as one choice, then its airports', () => {
    const r = searchPlaces('london');
    expect(r[0]).toMatchObject({ iata: 'LON', kind: 'city', city: 'London' });
    expect(r.slice(1).map((x) => x.iata)).toEqual(expect.arrayContaining(['LHR', 'LGW']));
  });
  it('hides airfields without scheduled flights', () => {
    const codes = searchPlaces('madrid').map((x) => x.iata);
    expect(codes).toContain('MAD');
    expect(codes).not.toContain('TOJ');
  });
  it('knows city codes', () => {
    expect(getAirport('LON')?.city).toBe('London');
    expect(airportsOf('NYC')).toEqual(['EWR', 'JFK', 'LGA']);
    expect(airportsOf('BNE')).toEqual(['BNE']);
  });
});
