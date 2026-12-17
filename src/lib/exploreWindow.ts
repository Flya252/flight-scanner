import { addDays } from './dates';

export const MAX_EXPLORE_DAYS = 180;
/** Up to this many days, Explore asks Google about each day on its own (one search per day). */
export const EXPLORE_DAILY_UP_TO = 7;

/** Dates Explore checks for one From airport: every day for short windows, else 5 dates spread over the window. */
export const EXPLORE_SAMPLES = 5;
export function exploreAsks(days: number, today: string): { outboundDate: string }[] {
  if (days <= EXPLORE_DAILY_UP_TO) return Array.from({ length: days }, (_, i) => ({ outboundDate: addDays(today, i) }));
  const step = Math.floor(days / EXPLORE_SAMPLES);
  return Array.from({ length: EXPLORE_SAMPLES }, (_, i) => ({ outboundDate: addDays(today, 1 + i * step) }));
}
