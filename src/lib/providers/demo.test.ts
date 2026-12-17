import { describe, it, expect } from 'vitest';
import { demoProvider } from './demo';
import { multiSearch } from '../search';

describe('demo provider', () => {
  it('supports round trips', async () => {
    const r = await multiSearch(
      { origins: ['BNE'], destinations: ['SYD'], departDate: '2027-01-10', returnDate: '2027-01-15', flexDays: 3 },
      demoProvider,
    );
    expect(r.results.length).toBeGreaterThan(0);
    expect(r.results.every((f) => f.returnAt)).toBe(true);
  });
});
