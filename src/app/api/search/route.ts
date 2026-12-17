import type { NextRequest } from 'next/server';
import { parseAirportList, placesFor } from '@/lib/airports';
import { multiSearch } from '@/lib/search';
import { getProvider, isDemo } from '@/lib/server/env';
import { bool, int, str } from '@/lib/server/params';
import { errorResponse } from '@/lib/server/respond';

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const result = await multiSearch(
      {
        origins: parseAirportList(str(sp, 'from')!),
        destinations: parseAirportList(str(sp, 'to')!),
        departDate: str(sp, 'depart')!,
        returnDate: str(sp, 'return', false),
        flexDays: int(sp, 'flex', 0),
        directOnly: bool(sp, 'direct'),
      },
      getProvider(),
    );
    return Response.json({ ...result, places: placesFor(result.results.flatMap((r) => [r.origin, r.destination])), demo: isDemo() });
  } catch (e) {
    return errorResponse(e);
  }
}
