import 'server-only';
import { getCloudflareContext } from '@opennextjs/cloudflare';
import { CACHE_HOURS, cachedGoogle, type Google, type SharedStore } from '../google';
import { bookingOptions, exploreDestinations, liveCheck, searchesLeft } from '../providers/serpapi';
import { ConfigError } from './respond';

export function getSerpApiKey(): string {
  const k = process.env.SERPAPI_KEY;
  if (!k) throw new ConfigError('Live search is not set up yet (SERPAPI_KEY is missing).');
  return k;
}

type KV = { get(k: string): Promise<string | null>; put(k: string, v: string, o: { expirationTtl: number }): Promise<void> };

/** The Cloudflare KV store for saved answers (binding CACHE), looked up per request. Missing locally. */
const kvStore: SharedStore = {
  async get(key) {
    const kv = kv_();
    return kv ? kv.get(key) : null;
  },
  async put(key, value, ttl) {
    await kv_()?.put(key, value, { expirationTtl: ttl });
  },
};
function kv_(): KV | undefined {
  try {
    return (getCloudflareContext().env as unknown as { CACHE?: KV }).CACHE;
  } catch {
    return undefined;
  }
}

let google: Google | undefined;
let googleKey: string | undefined;

/** Google Flights and Google explore through SerpApi. Answers are kept 6 hours so repeats are free. */
export function getGoogle(): Google {
  const key = getSerpApiKey();
  if (!google || googleKey !== key) {
    google = cachedGoogle({
      left: () => searchesLeft(key),
      flights: (p) => liveCheck(p, key),
      explore: (p) => exploreDestinations(p, key),
    }, CACHE_HOURS * 3600_000, Date.now, kvStore);
    googleKey = key;
  }
  return google;
}

export { bookingOptions };
