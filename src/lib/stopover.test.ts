import { describe, it, expect } from 'vitest';
import { candidateHubs, findStopovers } from './stopover';
import { fare, fakeProvider } from './testing';
import { InputError } from './types';
import { HUBS } from '@/data/hubs';

describe('candidateHubs', () => {
  it('keeps hubs roughly on the way', () => {
    const hubs = candidateHubs('BNE', 'LHR', [...HUBS], 1.2, 99);
    expect(hubs).toContain('SIN');
    expect(hubs).toContain('DXB');
    expect(hubs).not.toContain('AKL');
    expect(hubs).not.toContain('LAX');
    expect(hubs).not.toContain('BNE');
  });
});

describe('findStopovers', () => {
  const base = {
    origin: 'BNE',
    destination: 'LHR',
    departDate: '2027-03-01',
    arriveBy: '2027-03-10',
    flexDays: 1,
    minNights: 3,
    maxNights: 5,
  };
  const fares = [
    fare('BNE', 'SIN', '2027-03-01', 300),
    fare('BNE', 'SIN', '2027-03-02', 250),
    fare('SIN', 'LHR', '2027-03-06', 500), // 4-5 nights after SIN legs: ok
    fare('SIN', 'LHR', '2027-03-03', 200), // too soon
    fare('SIN', 'LHR', '2027-03-15', 100), // after arriveBy+flex
    fare('BNE', 'DXB', '2027-03-01', 600),
    fare('DXB', 'LHR', '2027-03-05', 150),
    fare('BNE', 'BKK', '2027-02-25', 100), // outside depart flex
    fare('BKK', 'LHR', '2027-03-01', 100),
  ];

  it('pairs legs within the nights and dates, cheapest per hub, sorted by total', async () => {
    const { p } = fakeProvider(fares);
    const r = await findStopovers(base, p, ['SIN', 'DXB', 'BKK']);
    expect(r.options.map((o) => [o.hub, o.total, o.nights])).toEqual([
      ['DXB', 750, 4],
      ['SIN', 750, 4],
    ]);
    expect(r.options[1].leg1.price).toBe(250);
  });

  it('rejects bad input', async () => {
    const { p } = fakeProvider(fares);
    await expect(findStopovers({ ...base, destination: 'BNE' }, p)).rejects.toThrow(InputError);
    await expect(findStopovers({ ...base, arriveBy: '2027-02-01' }, p)).rejects.toThrow(InputError);
    await expect(findStopovers({ ...base, minNights: 6 }, p)).rejects.toThrow(InputError);
    await expect(findStopovers({ ...base, flexDays: 8 }, p)).rejects.toThrow(InputError);
    await expect(findStopovers({ ...base, destination: 'ZZZ' }, p)).rejects.toThrow(InputError);
  });
});

describe('stopover limits', () => {
  it('searches at most 10 hubs, in priority order', () => {
    const hubs = candidateHubs('BNE', 'LHR', [...HUBS], 1.2, 10);
    expect(hubs.length).toBe(10);
    expect(hubs.slice(0, 2)).toEqual(['SIN', 'DXB']);
  });
  it('does not let the second flight leave after arrive-by', async () => {
    const { p } = fakeProvider([fare('BNE', 'SIN', '2027-03-01', 100), fare('SIN', 'LHR', '2027-03-11', 100)]);
    const r = await findStopovers(
      { origin: 'BNE', destination: 'LHR', departDate: '2027-03-01', arriveBy: '2027-03-10', flexDays: 2, minNights: 1, maxNights: 20 },
      p,
      ['SIN'],
    );
    expect(r.options).toEqual([]);
  });
});
