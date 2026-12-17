import { describe, it, expect } from 'vitest';
import { restorableQuery } from './rememberSearch';

describe('restorableQuery', () => {
  it('returns nothing when nothing was saved', () => {
    expect(restorableQuery(null, '2027-01-01')).toBeNull();
    expect(restorableQuery('', '2027-01-01')).toBeNull();
  });
  it('keeps a search with future dates as is', () => {
    expect(restorableQuery('from=OOL&to=SYD&depart=2027-02-01', '2027-01-01')).toBe('from=OOL&to=SYD&depart=2027-02-01');
  });
  it('drops all dates when any of them has passed, keeping airports', () => {
    expect(restorableQuery('from=OOL&to=LHR&depart=2026-12-01&arriveBy=2027-02-01&flex=2', '2027-01-01')).toBe('from=OOL&to=LHR&flex=2');
  });
});
