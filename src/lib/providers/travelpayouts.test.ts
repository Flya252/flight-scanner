import { describe, it, expect, vi } from 'vitest';
import fixture from './__fixtures__/tp-prices.json';
import { buildPricesForDatesUrl, createTravelpayoutsProvider, ProviderError } from './travelpayouts';

const okFetch = (body: unknown, status = 200) =>
  vi.fn(async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;

describe('travelpayouts', () => {
  it('builds an AU/AUD URL and omits a missing destination', () => {
    const u = new URL(buildPricesForDatesUrl({ origin: 'BNE', departMonthOrDate: '2027-01', oneWay: true }, 'tok'));
    expect(u.origin + u.pathname).toBe('https://api.travelpayouts.com/aviasales/v3/prices_for_dates');
    expect(u.searchParams.get('currency')).toBe('aud');
    expect(u.searchParams.get('market')).toBe('au');
    expect(u.searchParams.get('origin')).toBe('BNE');
    expect(u.searchParams.has('destination')).toBe(false);
    expect(u.searchParams.get('departure_at')).toBe('2027-01');
    expect(u.searchParams.get('one_way')).toBe('true');
    expect(u.searchParams.get('limit')).toBe('100');
  });

  it('caps limit at 1000', () => {
    const u = new URL(
      buildPricesForDatesUrl({ origin: 'BNE', departMonthOrDate: '2027-01', oneWay: true, limit: 5000 }, 't'),
    );
    expect(u.searchParams.get('limit')).toBe('1000');
  });

  it('maps the response into FareOptions', async () => {
    const p = createTravelpayoutsProvider('tok', okFetch(fixture));
    const fares = await p.pricesForDates({ origin: 'BNE', destination: 'SYD', departMonthOrDate: '2027-01', oneWay: true });
    expect(fares).toHaveLength(2);
    expect(fares[0]).toMatchObject({
      source: 'cached',
      origin: 'BNE',
      destination: 'SYD',
      price: 89,
      airline: 'JQ',
      flightNumber: '811',
      stops: 0,
      durationMin: 95,
      departAt: '2027-01-10T06:00:00+10:00',
    });
    expect(fares[0].returnAt).toBeUndefined();
    expect(fares[0].bookingUrl.startsWith('https://www.aviasales.com/search/BNE1001SYD1')).toBe(true);
    expect(fares[1]).toMatchObject({ origin: 'LHR', destination: 'BKK', flightNumber: '917', stops: 1 });
  });

  it('throws ProviderError on HTTP errors and success:false', async () => {
    const q = { origin: 'BNE', departMonthOrDate: '2027-01', oneWay: true };
    await expect(createTravelpayoutsProvider('t', okFetch({}, 500)).pricesForDates(q)).rejects.toThrow(ProviderError);
    await expect(
      createTravelpayoutsProvider('t', okFetch({ success: false, error: 'bad token' })).pricesForDates(q),
    ).rejects.toThrow(/bad token/);
  });
});
