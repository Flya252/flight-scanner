import type { NextRequest } from 'next/server';
import { searchAirports } from '@/lib/airports';

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get('q') ?? '';
  return Response.json(
    searchAirports(q, 8).map(({ iata, name, city, country }) => ({ iata, name, city, country })),
  );
}
