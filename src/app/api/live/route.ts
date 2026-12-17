import type { NextRequest } from 'next/server';
import { aviasalesSearchUrl, withMarker } from '@/lib/affiliate';
import { airportsOf, parseAirportList } from '@/lib/airports';
import { isIsoDate } from '@/lib/dates';
import { liveCheck, searchesLeft } from '@/lib/providers/serpapi';
import { getMarker, getSerpApiKey } from '@/lib/server/env';
import { errorResponse } from '@/lib/server/respond';
import { InputError } from '@/lib/types';

/** How many free live checks are left this month (SerpApi's own quota). */
export async function GET() {
  try {
    const left = await searchesLeft(getSerpApiKey());
    return Response.json({ searchesLeft: left, reason: left <= 0 ? 'No free live checks left this month.' : undefined });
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

    // Never go past the free monthly quota, so this never costs money.
    const left = await searchesLeft(key);
    if (left <= 0) return Response.json({ error: 'No free live checks left this month.', searchesLeft: 0 }, { status: 429 });

    const marker = getMarker();
    const fares = (await liveCheck({ origins: origins.flatMap(airportsOf), destination: airportsOf(destination).join(','), departDate: body.depart, returnDate: body.return }, key)).map(
      (f) =>
        marker
          ? {
              ...f,
              altUrl: f.bookingUrl,
              bookingUrl: withMarker(aviasalesSearchUrl(f.origin, body.depart!, f.destination, body.return), marker),
            }
          : f,
    );
    return Response.json({ fares, searchesLeft: left - 1 });
  } catch (e) {
    return errorResponse(e);
  }
}
