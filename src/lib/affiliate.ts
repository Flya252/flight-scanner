import type { FareProvider } from './types';

/** Add the Travelpayouts partner ID (marker) to Aviasales links. Other links are left alone. */
export function withMarker(url: string, marker: string | undefined): string {
  if (!marker) return url;
  try {
    const u = new URL(url);
    if (!/(^|\.)aviasales\.[a-z.]+$/.test(u.hostname)) return url;
    u.searchParams.set('marker', marker);
    return u.toString();
  } catch {
    return url;
  }
}

const ddmm = (date: string) => date.slice(8, 10) + date.slice(5, 7);

/** Aviasales search page for 1 adult, e.g. /search/BNE1001SYD1 or /search/BNE1001SYD15011. */
export function aviasalesSearchUrl(origin: string, departDate: string, destination: string, returnDate?: string): string {
  return `https://www.aviasales.com/search/${origin}${ddmm(departDate)}${destination}${returnDate ? ddmm(returnDate) : ''}1`;
}

/** Wrap a provider so every fare's booking link carries the marker. */
export function withAffiliate(inner: FareProvider, marker: string | undefined): FareProvider {
  if (!marker) return inner;
  return {
    async pricesForDates(q) {
      const fares = await inner.pricesForDates(q);
      return fares.map((f) => ({ ...f, bookingUrl: withMarker(f.bookingUrl, marker) }));
    },
  };
}
