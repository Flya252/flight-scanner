import type { NextRequest } from 'next/server';
import { parseAirportList, placesFor } from '@/lib/airports';
import { findStopovers } from '@/lib/stopover';
import { getProvider, isDemo } from '@/lib/server/env';
import { int, str } from '@/lib/server/params';
import { errorResponse } from '@/lib/server/respond';
import { InputError } from '@/lib/types';

function one(sp: URLSearchParams, name: string): string {
  const list = parseAirportList(str(sp, name)!);
  if (list.length !== 1) throw new InputError(`Use one airport for "${name}".`);
  return list[0];
}

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const result = await findStopovers(
      {
        origin: one(sp, 'from'),
        destination: one(sp, 'to'),
        departDate: str(sp, 'depart')!,
        arriveBy: str(sp, 'arriveBy')!,
        flexDays: int(sp, 'flex', 0),
        minNights: int(sp, 'minNights', 2),
        maxNights: int(sp, 'maxNights', 5),
      },
      getProvider(),
    );
    return Response.json({ ...result, places: placesFor(result.options.flatMap((o) => [o.hub, o.leg1.origin, o.leg2.destination])), demo: isDemo() });
  } catch (e) {
    return errorResponse(e);
  }
}
