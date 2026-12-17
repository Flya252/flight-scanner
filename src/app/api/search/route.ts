import type { NextRequest } from 'next/server';
import { parseAirportList, placesFor } from '@/lib/airports';
import { todayIn } from '@/lib/dates';
import { EVERYWHERE, searchEverywhere, searchFlights } from '@/lib/google';
import { getGoogle } from '@/lib/server/env';
import { bool, int, str } from '@/lib/server/params';
import { errorResponse } from '@/lib/server/respond';

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const to = str(sp, 'to')!;
    const common = {
      origins: parseAirportList(str(sp, 'from')!),
      departDate: str(sp, 'depart')!,
      returnDate: str(sp, 'return', false),
      directOnly: bool(sp, 'direct'),
      today: todayIn('Australia/Brisbane'),
    };
    const g = getGoogle();
    const results =
      to.toLowerCase() === EVERYWHERE
        ? await searchEverywhere({ ...common, reach: str(sp, 'reach', false) === 'near' ? 'near' : 'world' }, g)
        : await searchFlights({ ...common, destinations: parseAirportList(to), flexDays: Math.min(int(sp, 'flex', 0), 1) }, g);
    return Response.json({
      results,
      errors: [],
      places: placesFor(results.flatMap((r) => [r.origin, r.destination, ...(r.legs ?? []).flatMap((l) => [l.from, l.to])])),
    });
  } catch (e) {
    return errorResponse(e);
  }
}
