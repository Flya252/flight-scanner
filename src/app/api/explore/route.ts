import type { NextRequest } from 'next/server';
import { parseAirportList, placesFor } from '@/lib/airports';
import { todayIn } from '@/lib/dates';
import { exploreWindow } from '@/lib/google';
import { getGoogle } from '@/lib/server/env';
import { bool, int, str } from '@/lib/server/params';
import { errorResponse } from '@/lib/server/respond';

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const destinations = await exploreWindow(
      { origins: parseAirportList(str(sp, 'from')!), days: int(sp, 'days', 30), today: todayIn('Australia/Brisbane'), directOnly: bool(sp, 'direct'), depth: sp.get('depth') === 'thorough' ? 'thorough' : 'quick' },
      getGoogle(),
    );
    return Response.json({ destinations, errors: [], places: placesFor(destinations.flatMap((d) => [d.destination, d.cheapest.origin])) });
  } catch (e) {
    return errorResponse(e);
  }
}
