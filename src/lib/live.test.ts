import { describe, it, expect, vi } from 'vitest';
import { liveFares, liveParamsFor, mergeLive } from './live';
import { fare } from './testing';

describe('live search', () => {
  it('expands city codes into airports in one request', () => {
    const p = liveParamsFor(['LON'], ['NYC', 'BOS'], '2027-01-10');
    expect(p.origins).toEqual(['LCY', 'LGW', 'LHR', 'LTN', 'SEN', 'STN']);
    expect(p.destination).toBe('EWR,JFK,LGA,BOS,PSM'); // Boston is a city code too
  });

  it('stops at the monthly quota without searching', async () => {
    const search = vi.fn();
    const r = await liveFares(liveParamsFor(['BNE'], ['SYD'], '2027-01-10'), { searchesLeft: async () => 0, search });
    expect(r.status.state).toBe('quota');
    expect(search).not.toHaveBeenCalled();
  });

  it('serves a repeat search from memory', async () => {
    const search = vi.fn(async () => [fare('BNE', 'MEL', '2027-01-11', 99, { source: 'live' })]);
    const deps = { searchesLeft: async () => 10, search };
    const p = liveParamsFor(['BNE'], ['MEL'], '2027-01-11');
    await liveFares(p, deps);
    const r = await liveFares(p, deps);
    expect(search).toHaveBeenCalledTimes(1);
    expect(r.fares).toHaveLength(1);
  });

  it('reports errors instead of throwing', async () => {
    const r = await liveFares(liveParamsFor(['BNE'], ['PER'], '2027-01-12'), { searchesLeft: async () => 5, search: async () => { throw new Error('nope'); } });
    expect(r.status).toEqual({ state: 'error', message: 'nope' });
  });

  it('replaces saved prices on the live date and keeps other days', () => {
    const live = [fare('BNE', 'SYD', '2027-01-10', 120, { source: 'live', id: 'l' })];
    const cached = [fare('BNE', 'SYD', '2027-01-10', 90), fare('BNE', 'SYD', '2027-01-11', 100)];
    expect(mergeLive(live, cached, ['2027-01-10']).map((f) => f.price)).toEqual([100, 120]);
  });
});
