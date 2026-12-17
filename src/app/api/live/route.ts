import type { NextRequest } from 'next/server';
import { aviasalesSearchUrl, withMarker } from '@/lib/affiliate';
import { parseAirportList } from '@/lib/airports';
import { isIsoDate, todayIn } from '@/lib/dates';
import { liveCheck, searchesLeft } from '@/lib/providers/serpapi';
import { getMarker, getSerpApiKey, liveLimitConfig } from '@/lib/server/env';
import { cacheCounter, createLiveLimiter, visitorId } from '@/lib/server/limits';
import { errorResponse } from '@/lib/server/respond';
import { InputError } from '@/lib/types';

const limiter = () => createLiveLimiter(cacheCounter(), liveLimitConfig());
const today = () => todayIn('Australia/Brisbane');

/** How many live checks this visitor can still run (smaller of their own allowance and the monthly quota). */
export async function GET(req: NextRequest) {
  try {
    const key = getSerpApiKey();
    const [left, status] = await Promise.all([searchesLeft(key), limiter().status(await visitorId(req), today())]);
    return Response.json({
      searchesLeft: status.allowed ? Math.min(left, status.visitorLeft) : 0,
      reason: left <= 0 ? 'No live checks left this month.' : status.reason,
    });
  } catch (e) {
    return errorResponse(e);
  }
}

/** Run one live check: body { from: "BNE,OOL", to: "SYD", depart, return? } */
export async function POST(req: NextRequest) {
  try {
    const key = getSerpApiKey();
    const body = (await req.json().catch(() => ({}))) as Record<string, string | undefined>;
    const origins = parseAirportList(body.from ?? '');
    const [destination, ...rest] = parseAirportList(body.to ?? '');
    if (rest.length) throw new InputError('Live check takes one destination.');
    if (!body.depart || !isIsoDate(body.depart)) throw new InputError('Departure date must be YYYY-MM-DD.');
    if (body.return && !isIsoDate(body.return)) throw new InputError('Return date must be YYYY-MM-DD.');
    if (body.return && body.return < body.depart) throw new InputError('Return date is before the departure date.');

    const lim = limiter();
    const visitor = await visitorId(req);
    const day = today();
    const status = await lim.status(visitor, day);
    if (!status.allowed) return Response.json({ error: status.reason, searchesLeft: 0 }, { status: 429 });
    const left = await searchesLeft(key);
    if (left <= 0) return Response.json({ error: 'No live checks left this month.', searchesLeft: 0 }, { status: 429 });

    await lim.record(visitor, day);
    const marker = getMarker();
    const fares = (await liveCheck({ origins, destination, departDate: body.depart, returnDate: body.return }, key)).map(
      (f) =>
        marker
          ? {
              ...f,
              altUrl: f.bookingUrl,
              bookingUrl: withMarker(aviasalesSearchUrl(f.origin, body.depart!, f.destination, body.return), marker),
            }
          : f,
    );
    return Response.json({ fares, searchesLeft: Math.min(left - 1, status.visitorLeft - 1) });
  } catch (e) {
    return errorResponse(e);
  }
}
