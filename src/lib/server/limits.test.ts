import { describe, it, expect } from 'vitest';
import { createLiveLimiter, memoryCounter } from './limits';

describe('live check limiter', () => {
  const day = '2027-01-10';
  it('allows each visitor a few checks a day', async () => {
    const l = createLiveLimiter(memoryCounter(), { perVisitorDaily: 2, dailyCap: 100 });
    expect((await l.status('a', day)).visitorLeft).toBe(2);
    await l.record('a', day);
    await l.record('a', day);
    expect((await l.status('a', day)).allowed).toBe(false);
    expect((await l.status('b', day)).allowed).toBe(true);
    expect((await l.status('a', '2027-01-11')).allowed).toBe(true);
  });
  it('stops everyone once the daily cap is reached', async () => {
    const l = createLiveLimiter(memoryCounter(), { perVisitorDaily: 5, dailyCap: 2 });
    await l.record('a', day);
    await l.record('b', day);
    const s = await l.status('c', day);
    expect(s.allowed).toBe(false);
    expect(s.reason).toMatch(/today/i);
  });
});
