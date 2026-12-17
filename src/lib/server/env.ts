import 'server-only';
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
  const key = isDemo() ? 'demo' : process.env.TRAVELPAYOUTS_TOKEN!;
  if (!provider || providerKey !== key) {
    provider = cachedProvider(key === 'demo' ? demoProvider : createTravelpayoutsProvider(key));
    providerKey = key;
  }
  return provider;
}

export function getSerpApiKey(): string {
  const k = process.env.SERPAPI_KEY;
  if (!k) throw new ConfigError('Live price checks are not set up yet (SERPAPI_KEY is missing).');
  return k;
}
