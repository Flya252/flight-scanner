import type { NextRequest } from 'next/server';
import { parseAirportList, placesFor } from '@/lib/airports';
import { EVERYWHERE, multiSearch, searchEverywhere } from '@/lib/search';
import { getProvider, isDemo } from '@/lib/server/env';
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
      flexDays: int(sp, 'flex', 0),
      directOnly: bool(sp, 'direct'),
    };
    const result =
      to.toLowerCase() === EVERYWHERE
        ? await searchEverywhere(common, getProvider())
        : await multiSearch({ ...common, destinations: parseAirportList(to) }, getProvider());
    return Response.json({ ...result, places: placesFor(result.results.flatMap((r) => [r.origin, r.destination])), demo: isDemo() });
  } catch (e) {
    return errorResponse(e);
  }
}
