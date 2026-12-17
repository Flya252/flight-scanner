import type { NextRequest } from 'next/server';
import { aviasalesSearchUrl, withMarker } from '@/lib/affiliate';
import { parseAirportList, placesFor } from '@/lib/airports';
import { liveFares, liveParamsFor, mergeLive, type LiveStatus } from '@/lib/live';
import { liveCheck, searchesLeft } from '@/lib/providers/serpapi';
import { EVERYWHERE, multiSearch, searchEverywhere } from '@/lib/search';
import { getMarker, getProvider, isDemo } from '@/lib/server/env';
import { bool, int, str } from '@/lib/server/params';
import { errorResponse } from '@/lib/server/respond';
import type { FareOption } from '@/lib/types';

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

    let results: FareOption[];
    let errors;
    let live: LiveStatus | undefined;
    if (to.toLowerCase() === EVERYWHERE) {
      ({ results, errors } = await searchEverywhere(common, getProvider()));
    } else {
      const destinations = parseAirportList(to);
      // Saved prices (Travelpayouts) and one live Google Flights search for the chosen date, side by side.
      const key = process.env.SERPAPI_KEY;
      const [saved, liveRes] = await Promise.all([
        multiSearch({ ...common, destinations }, getProvider()),
        liveFares(
          liveParamsFor(common.origins, destinations, common.departDate, common.returnDate, common.directOnly),
          key ? { searchesLeft: () => searchesLeft(key), search: (p) => liveCheck(p, key) } : null,
        ),
      ]);
      const marker = getMarker();
      const liveFaresOut = liveRes.fares.map((f) => ({
        ...f,
        altUrl: f.bookingUrl,
        bookingUrl: withMarker(aviasalesSearchUrl(f.origin, common.departDate, f.destination, common.returnDate), marker),
      }));
      results = mergeLive(liveFaresOut, saved.results, [common.departDate]);
      errors = saved.errors;
      live = liveRes.status;
    }
    return Response.json({
      results,
      errors,
      live,
      places: placesFor(results.flatMap((r) => [r.origin, r.destination, ...(r.legs ?? []).flatMap((l) => [l.from, l.to])])),
      demo: isDemo(),
    });
  } catch (e) {
    return errorResponse(e);
  }
}
