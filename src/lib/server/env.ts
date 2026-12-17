import 'server-only';
import { withAffiliate } from '../affiliate';
import { createTravelpayoutsProvider } from '../providers/travelpayouts';
import { demoProvider } from '../providers/demo';
import type { FareProvider } from '../types';
import { cachedProvider } from './cache';
import { ConfigError } from './respond';

let provider: FareProvider | undefined;
let providerKey: string | undefined;

export function isDemo(): boolean {
  return process.env.DEMO_DATA === '1' || !process.env.TRAVELPAYOUTS_TOKEN;
}

/** Travelpayouts (cached), or demo data when no token is configured. */
export function getProvider(): FareProvider {
  const token = isDemo() ? 'demo' : process.env.TRAVELPAYOUTS_TOKEN!;
  const marker = getMarker();
  const key = `${token}|${marker ?? ''}`;
  if (!provider || providerKey !== key) {
    const base = cachedProvider(token === 'demo' ? demoProvider : createTravelpayoutsProvider(token));
    provider = withAffiliate(base, marker);
    providerKey = key;
  }
  return provider;
}

export function getSerpApiKey(): string {
  const k = process.env.SERPAPI_KEY;
  if (!k) throw new ConfigError('Live price checks are not set up yet (SERPAPI_KEY is missing).');
  return k;
}

/** Travelpayouts partner ID added to booking links, if set. */
export function getMarker(): string | undefined {
  const m = process.env.TRAVELPAYOUTS_MARKER?.trim();
  return m && /^[A-Za-z0-9_.-]+$/.test(m) ? m : undefined;
}

function intEnv(name: string, fallback: number): number {
  const n = Number(process.env[name]);
  return Number.isInteger(n) && n >= 0 ? n : fallback;
}

/** Fair-use limits for the shared live checks. */
export function liveLimitConfig() {
  return {
    perVisitorDaily: intEnv('LIVE_CHECKS_PER_VISITOR_DAILY', 3),
    dailyCap: intEnv('LIVE_CHECKS_DAILY_CAP', 8),
  };
}
