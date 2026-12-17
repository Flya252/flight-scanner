import { describe, it, expect, vi } from 'vitest';
import { cachedProvider } from './cache';
import { fakeProvider, fare } from '../testing';

describe('cachedProvider', () => {
  it('serves repeat queries from cache until expiry', async () => {
    const { p, calls } = fakeProvider([fare('BNE', 'SYD', '2027-01-10', 100)]);
    let now = 0;
    const c = cachedProvider(p, 1000, () => now);
    const q = { origin: 'BNE', destination: 'SYD', departMonthOrDate: '2027-01', oneWay: true };
    await c.pricesForDates(q);
    await c.pricesForDates({ ...q });
    expect(calls).toHaveLength(1);
    now = 1001;
    await c.pricesForDates(q);
    expect(calls).toHaveLength(2);
  });
  it('does not cache failures', async () => {
    const inner = { pricesForDates: vi.fn().mockRejectedValueOnce(new Error('x')).mockResolvedValue([]) };
    const c = cachedProvider(inner);
    const q = { origin: 'BNE', departMonthOrDate: '2027-01', oneWay: true };
    await expect(c.pricesForDates(q)).rejects.toThrow();
    await c.pricesForDates(q);
    expect(inner.pricesForDates).toHaveBeenCalledTimes(2);
  });
});
