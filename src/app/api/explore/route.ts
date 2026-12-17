import type { NextRequest } from 'next/server';
import { parseAirportList, placesFor } from '@/lib/airports';
import { todayIn } from '@/lib/dates';
import { explore, type ExploreDays } from '@/lib/explore';
import { getProvider, isDemo } from '@/lib/server/env';
import { bool, int, str } from '@/lib/server/params';
import { errorResponse } from '@/lib/server/respond';

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const result = await explore(
      {
        origins: parseAirportList(str(sp, 'from')!),
        days: int(sp, 'days', 30) as ExploreDays,
        today: todayIn('Australia/Brisbane'),
        directOnly: bool(sp, 'direct'),
      },
      getProvider(),
    );
    return Response.json({ ...result, places: placesFor(result.destinations.flatMap((d) => [d.destination, d.cheapest.origin])), demo: isDemo() });
  } catch (e) {
    return errorResponse(e);
  }
}
