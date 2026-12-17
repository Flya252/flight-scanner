import { accountUsage } from '@/lib/providers/serpapi';
import { getSerpApiKey } from '@/lib/server/env';
import { errorResponse } from '@/lib/server/respond';

/** Searches used and left this month (the SerpApi account check is free). */
export async function GET() {
  try {
    return Response.json(await accountUsage(getSerpApiKey()), { headers: { 'cache-control': 'no-store' } });
  } catch (e) {
    return errorResponse(e);
  }
}
