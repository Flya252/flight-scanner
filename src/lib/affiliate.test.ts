import { describe, it, expect } from 'vitest';
import { aviasalesSearchUrl, withAffiliate, withMarker } from './affiliate';
import { fakeProvider, fare } from './testing';

describe('affiliate', () => {
  it('adds the marker to Aviasales links only', () => {
    expect(withMarker('https://www.aviasales.com/search/BNE1001SYD1?t=x', '12345')).toBe(
      'https://www.aviasales.com/search/BNE1001SYD1?t=x&marker=12345',
    );
    expect(withMarker('https://www.google.com/travel/flights', '12345')).toBe('https://www.google.com/travel/flights');
  });
  it('replaces an existing marker and ignores an empty one', () => {
    expect(withMarker('https://www.aviasales.com/?marker=old', '9')).toBe('https://www.aviasales.com/?marker=9');
    expect(withMarker('https://www.aviasales.com/', undefined)).toBe('https://www.aviasales.com/');
  });
  it('builds an Aviasales search link', () => {
    expect(aviasalesSearchUrl('BNE', '2027-01-10', 'SYD')).toBe('https://www.aviasales.com/search/BNE1001SYD1');
    expect(aviasalesSearchUrl('BNE', '2027-01-10', 'SYD', '2027-01-15')).toBe('https://www.aviasales.com/search/BNE1001SYD15011');
  });
  it('wraps a provider so every fare link carries the marker', async () => {
    const { p } = fakeProvider([fare('BNE', 'SYD', '2027-01-10', 100, { bookingUrl: 'https://www.aviasales.com/search/X' })]);
    const [f] = await withAffiliate(p, '777').pricesForDates({ origin: 'BNE', departMonthOrDate: '2027-01', oneWay: true });
    expect(f.bookingUrl).toBe('https://www.aviasales.com/search/X?marker=777');
  });
});
