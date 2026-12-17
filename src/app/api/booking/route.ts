import type { NextRequest } from 'next/server';
import { airportsOf } from '@/lib/airports';
import { isIsoDate } from '@/lib/dates';
import { bookingOptions, searchesLeft } from '@/lib/providers/serpapi';
import { getSerpApiKey } from '@/lib/server/env';
import { errorResponse } from '@/lib/server/respond';
import { InputError } from '@/lib/types';

/** Booking sites and prices for one live flight: body { token, from, to, depart }. Uses one free live search. */
export async function POST(req: NextRequest) {
  try {
    const key = getSerpApiKey();
    const b = (await req.json().catch(() => ({}))) as Record<string, string | undefined>;
    if (!b.token || b.token.length > 4000) throw new InputError('Missing flight.');
    if (!b.from || !b.to || !/^[A-Z,]{3,60}$/.test(b.from) || !/^[A-Z,]{3,60}$/.test(b.to)) throw new InputError('Bad airports.');
    if (!b.depart || !isIsoDate(b.depart)) throw new InputError('Bad date.');
    if ((await searchesLeft(key)) <= 0) return Response.json({ error: 'No free live searches left this month.' }, { status: 429 });
    const options = await bookingOptions(b.token, { origins: b.from.split(',').flatMap(airportsOf), destination: b.to.split(',').flatMap(airportsOf).join(','), departDate: b.depart }, key);
    return Response.json({ options });
  } catch (e) {
    return errorResponse(e);
  }
}
