import type { NextRequest } from 'next/server';
import { parseAirportList, placesFor } from '@/lib/airports';
import { todayIn } from '@/lib/dates';
import { findStopovers } from '@/lib/google';
import { getGoogle } from '@/lib/server/env';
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
        minNights: int(sp, 'minNights', 2),
        maxNights: int(sp, 'maxNights', 5),
        today: todayIn('Australia/Brisbane'),
      },
      getGoogle(),
    );
    const codes = result.options.flatMap((o) => [o.hub, o.leg1.origin, o.leg1.destination, o.leg2.origin, o.leg2.destination, ...(o.leg2.legs ?? []).flatMap((l) => [l.from, l.to])]);
    return Response.json({ ...result, errors: [], places: placesFor(codes) });
  } catch (e) {
    return errorResponse(e);
  }
}
