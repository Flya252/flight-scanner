/**
 * Fair use of the shared SerpApi quota without accounts:
 * each visitor gets a few live checks a day, and there's a daily cap for everyone,
 * so the free monthly quota lasts the month. SerpApi's own "searches left" is the hard monthly cap.
 */
export interface Counter {
  get(key: string): Promise<number>;
  incr(key: string): Promise<void>;
}

export function memoryCounter(): Counter {
  const m = new Map<string, number>();
  return {
    async get(k) {
      return m.get(k) ?? 0;
    },
    async incr(k) {
      m.set(k, (m.get(k) ?? 0) + 1);
    },
  };
}

/**
 * Counter on Cloudflare's Cache API. Needs no setup, but counts are per data centre and can be
 * evicted, so limits are best-effort. Falls back to memory outside Workers.
 */
export function cacheCounter(): Counter {
  const cache = (globalThis as unknown as { caches?: { default?: Cache } }).caches?.default;
  if (!cache) return memoryCounter();
  const req = (k: string) => new Request(`https://limits.flight-scanner.internal/${encodeURIComponent(k)}`);
  return {
    async get(k) {
      const hit = await cache.match(req(k));
      return hit ? Number(await hit.text()) || 0 : 0;
    },
    async incr(k) {
      const hit = await cache.match(req(k));
      const n = (hit ? Number(await hit.text()) || 0 : 0) + 1;
      await cache.put(req(k), new Response(String(n), { headers: { 'Cache-Control': 'max-age=172800' } }));
    },
  };
}

export type LimitConfig = { perVisitorDaily: number; dailyCap: number };
export type LimitStatus = { allowed: boolean; visitorLeft: number; reason?: string };

export function createLiveLimiter(counter: Counter, cfg: LimitConfig) {
  const vKey = (visitor: string, day: string) => `v:${day}:${visitor}`;
  const gKey = (day: string) => `g:${day}`;
  return {
    async status(visitor: string, day: string): Promise<LimitStatus> {
      const [v, g] = await Promise.all([counter.get(vKey(visitor, day)), counter.get(gKey(day))]);
      const visitorLeft = Math.max(0, cfg.perVisitorDaily - v);
      if (g >= cfg.dailyCap) return { allowed: false, visitorLeft: 0, reason: 'Live checks are used up for today. Try again tomorrow.' };
      if (!visitorLeft) return { allowed: false, visitorLeft: 0, reason: "You've used your live checks for today. Try again tomorrow." };
      return { allowed: true, visitorLeft };
    },
    async record(visitor: string, day: string) {
      await Promise.all([counter.incr(vKey(visitor, day)), counter.incr(gKey(day))]);
    },
  };
}

/** Hash the visitor's IP so raw addresses are never stored. */
export async function visitorId(req: Request): Promise<string> {
  const ip =
    req.headers.get('cf-connecting-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`fs-visitor:${ip}`));
  return [...new Uint8Array(hash)].slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join('');
}
