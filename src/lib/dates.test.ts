import { describe, it, expect } from 'vitest';
import { addDays, monthsBetween, isIsoDate, localDate } from './dates';

describe('dates', () => {
  it('adds days across months', () => {
    expect(addDays('2026-12-17', 30)).toBe('2027-01-16');
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
  });
  it('lists months in a range', () => {
    expect(monthsBetween('2026-12-17', '2027-01-16')).toEqual(['2026-12', '2027-01']);
    expect(monthsBetween('2027-01-02', '2027-01-05')).toEqual(['2027-01']);
  });
  it('validates ISO dates', () => {
    expect(isIsoDate('2027-02-28')).toBe(true);
    expect(isIsoDate('2027-02-30')).toBe(false);
    expect(isIsoDate('17/12/2026')).toBe(false);
  });
  it('takes the local date from a timestamp', () => {
    expect(localDate('2027-01-10T06:00:00+10:00')).toBe('2027-01-10');
  });
});

import { todayIn } from './dates';
describe('todayIn', () => {
  it('uses the Brisbane date, not UTC', () => {
    // 20:00 UTC on 16 Dec is 06:00 on 17 Dec in Brisbane
    expect(todayIn('Australia/Brisbane', new Date('2026-12-16T20:00:00Z'))).toBe('2026-12-17');
  });
});
