import 'server-only';
import { cachedGoogle, type Google } from '../google';
import { bookingOptions, exploreDestinations, liveCheck, searchesLeft } from '../providers/serpapi';
import { ConfigError } from './respond';

export function getSerpApiKey(): string {
  const k = process.env.SERPAPI_KEY;
  if (!k) throw new ConfigError('Live search is not set up yet (SERPAPI_KEY is missing).');
  return k;
}

let google: Google | undefined;
let googleKey: string | undefined;

/** Google Flights and Google explore through SerpApi, with a 30-minute memory so reloads are free. */
export function getGoogle(): Google {
  const key = getSerpApiKey();
  if (!google || googleKey !== key) {
    google = cachedGoogle({
      left: () => searchesLeft(key),
      flights: (p) => liveCheck(p, key),
      explore: (p) => exploreDestinations(p, key),
    });
    googleKey = key;
  }
  return google;
}

export { bookingOptions };
