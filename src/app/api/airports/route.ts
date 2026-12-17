import type { NextRequest } from 'next/server';
import { searchPlaces } from '@/lib/airports';

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get('q') ?? '';
  return Response.json(searchPlaces(q, 10));
}
