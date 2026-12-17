import { describe, it, expect, vi } from 'vitest';
import fixture from './__fixtures__/serp-flights.json';
import { bookingOptions, buildExploreUrl, googleFlightsLink, buildLiveUrl, exploreDestinations, liveCheck, searchesLeft } from './serpapi';
import { ProviderError } from './errors';

const fetchOf = (body: unknown, status = 200) =>
  vi.fn(async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;

describe('serpapi', () => {
  it('builds a one-way AU request with several origins', () => {
    const u = new URL(buildLiveUrl({ origins: ['BNE', 'OOL'], destination: 'SYD', departDate: '2027-01-10' }, 'k'));
    expect(u.origin + u.pathname).toBe('https://serpapi.com/search.json');
    const q = u.searchParams;
    expect(q.get('engine')).toBe('google_flights');
    expect(q.get('departure_id')).toBe('BNE,OOL');
    expect(q.get('arrival_id')).toBe('SYD');
    expect(q.get('type')).toBe('2');
    expect(q.has('return_date')).toBe(false);
    expect(q.get('currency')).toBe('AUD');
    expect(q.get('gl')).toBe('au');
  });

  it('uses round trip when a return date is given', () => {
    const u = new URL(
      buildLiveUrl({ origins: ['BNE'], destination: 'SYD', departDate: '2027-01-10', returnDate: '2027-01-15' }, 'k'),
    );
    expect(u.searchParams.get('type')).toBe('1');
    expect(u.searchParams.get('return_date')).toBe('2027-01-15');
  });

  it('maps best and other flights, skipping empty ones', async () => {
    const fares = await liveCheck({ origins: ['BNE', 'OOL'], destination: 'SYD', departDate: '2027-01-10' }, 'k', fetchOf(fixture));
    expect(fares).toHaveLength(2);
    expect(fares[0]).toMatchObject({ source: 'live', origin: 'BNE', destination: 'SYD', price: 92, stops: 0, airline: 'Jetstar', flightNumber: 'JQ 811', durationMin: 95 });
    expect(fares[0].departAt).toBe('2027-01-10T06:00');
    expect(fares[0].bookingUrl).toContain('google.com/travel/flights');
    expect(fares[1]).toMatchObject({ origin: 'OOL', destination: 'SYD', stops: 1, price: 180 });
  });

  it('reports errors', async () => {
    await expect(
      liveCheck({ origins: ['BNE'], destination: 'SYD', departDate: '2027-01-10' }, 'k', fetchOf({ error: 'Invalid API key' }, 401)),
    ).rejects.toThrow(ProviderError);
  });

  it('reads searches left from the account endpoint', async () => {
    const f = fetchOf({ plan_searches_left: 212, total_searches_left: 212 });
    expect(await searchesLeft('k', f)).toBe(212);
    expect(String((f as unknown as { mock: { calls: unknown[][] } }).mock.calls[0][0])).toContain('serpapi.com/account.json');
  });
});

describe('serpapi booking options', () => {
  it('lists sellers cheapest first, with the form data needed to book', async () => {
    const body = {
      booking_options: [
        { together: { book_with: 'Qantas', airline: true, airline_logos: ['q.png'], price: 210, option_title: 'Economy', baggage_prices: ['1 carry-on'], booking_request: { url: 'https://www.google.com/travel/clk/f', post_data: 'u=abc&x=1' } } },
        { together: { book_with: 'Gotogate', price: 180, booking_request: { url: 'https://www.google.com/travel/clk/f', post_data: 'u=def' } } },
        { together: { book_with: 'No link' } },
      ],
    };
    const opts = await bookingOptions('tok', { origins: ['BNE'], destination: 'SYD', departDate: '2027-01-10' }, 'k', fetchOf(body));
    expect(opts.map((o) => [o.seller, o.price])).toEqual([['Gotogate', 180], ['Qantas', 210]]);
    expect(opts[1]).toMatchObject({ isAirline: true, logos: ['q.png'], postData: 'u=abc&x=1', title: 'Economy' });
  });
});

describe('serpapi explore', () => {
  it('asks explore for a return trip a week later when the search is one-way (one-way explore returns nothing)', () => {
    const q = new URL(buildExploreUrl({ origin: 'BNE', outboundDate: '2027-02-01' }, 'k')).searchParams;
    expect(q.get('engine')).toBe('google_travel_explore');
    expect(q.get('type')).toBe('1');
    expect(q.get('outbound_date')).toBe('2027-02-01');
    expect(q.get('return_date')).toBe('2027-02-08');
  });
  it('maps destinations cheapest first, skipping ones without a price', async () => {
    const body = { destinations: [
      { name: 'Sydney', country: 'Australia', destination_airport: { code: 'SYD' }, start_date: '2027-02-01', flight_price: 120, number_of_stops: 0, airline: 'Qantas', flight_duration: 90, link: 'https://g' },
      { name: 'Perth', country: 'Australia', destination_airport: { code: 'PER' }, start_date: '2027-02-02', flight_price: 99 },
      { name: 'Nowhere', destination_airport: { code: 'XXX' } },
    ] };
    const r = await exploreDestinations({ origin: 'BNE', outboundDate: '2027-02-01' }, 'k', fetchOf(body));
    expect(r.map((h) => [h.destination, h.price])).toEqual([['PER', 99], ['SYD', 120]]);
    expect(r[1]).toMatchObject({ city: 'Sydney', stops: 0, airline: 'Qantas', link: 'https://g' });
  });
  it('treats "no results" from Google as an empty list', async () => {
    expect(await liveCheck({ origins: ['BNE'], destination: 'SYD', departDate: '2027-01-10' }, 'k', fetchOf({ error: "Google Flights hasn't returned any results for this query." }))).toEqual([]);
  });
});


describe('googleFlightsLink', () => {
  it('asks Google for a one-way trip unless there is a return date', () => {
    expect(decodeURIComponent(googleFlightsLink('SYD', 'MEL', '2027-02-01'))).toContain('One way flights from SYD to MEL on 2027-02-01');
    expect(decodeURIComponent(googleFlightsLink('SYD', 'MEL', '2027-02-01', '2027-02-05'))).toContain('returning 2027-02-05');
  });
});

describe('exploreDestinations retries', () => {
  it('asks again (skipping the saved copy) when Google answers empty', async () => {
    const urls: string[] = [];
    let n = 0;
    const f = (async (u: string) => {
      urls.push(u);
      n++;
      const body = n < 2 ? { error: 'Empty results for departure_id: "BNE".' } : { destinations: [{ name: 'Sydney', destination_airport: { code: 'SYD' }, start_date: '2027-02-01', flight_price: 99 }] };
      return { ok: true, json: async () => body };
    }) as unknown as typeof fetch;
    const r = await exploreDestinations({ origin: 'BNE', outboundDate: '2027-02-01' }, 'k', f);
    expect(r.map((h) => h.destination)).toEqual(['SYD']);
    expect(urls).toHaveLength(2);
    expect(new URL(urls[1]).searchParams.get('no_cache')).toBe('true');
  });
});
