import { addDays } from './dates';

export const MAX_EXPLORE_DAYS = 180;
/** Explore depth: Quick checks 3 dates (cheapest on searches), Thorough checks up to 7. */
export type ExploreDepth = 'quick' | 'thorough';
export const EXPLORE_DATES: Record<ExploreDepth, number> = { quick: 3, thorough: 7 };

/**
 * Dates Explore checks for one From airport (each is one search). Windows no longer than the
 * number of dates get every day; longer ones get that many dates spread evenly across it.
 */
export function exploreAsks(days: number, today: string, depth: ExploreDepth = 'quick'): { outboundDate: string }[] {
  const n = EXPLORE_DATES[depth];
  if (days <= n) return Array.from({ length: days }, (_, i) => ({ outboundDate: addDays(today, i) }));
  const step = days / n;
  return Array.from({ length: n }, (_, i) => ({ outboundDate: addDays(today, Math.round(step / 2 + i * step)) }));
}
