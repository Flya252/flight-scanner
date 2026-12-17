import { addDays, monthsBetween } from './dates';

export const MAX_EXPLORE_DAYS = 180;
/** Up to this many days, Explore asks Google about each day on its own (one search per day). */
export const EXPLORE_DAILY_UP_TO = 7;

/** What Explore asks Google for one From airport: each day, each month (up to two), or the next six months. */
export function exploreAsks(days: number, today: string): { outboundDate?: string; month?: number }[] {
  if (days <= EXPLORE_DAILY_UP_TO) return Array.from({ length: days }, (_, i) => ({ outboundDate: addDays(today, i) }));
  const months = monthsBetween(today, addDays(today, days));
  return months.length <= 2 ? months.map((m) => ({ month: Number(m.slice(5, 7)) })) : [{ month: 0 }];
}
