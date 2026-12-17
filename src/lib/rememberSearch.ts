/** Keep each page's last search (its URL query) on this device, so it comes back next visit. */

const DATE_KEYS = ['depart', 'return', 'arriveBy'];

/** Saved query to restore, or null. Past dates are dropped so the search isn't stale. */
export function restorableQuery(saved: string | null, today: string): string | null {
  if (!saved) return null;
  const p = new URLSearchParams(saved);
  if (DATE_KEYS.some((k) => (p.get(k) ?? '9999') < today)) for (const k of DATE_KEYS) p.delete(k);
  const q = p.toString();
  return q || null;
}

const ranKey = (path: string, query: string) => `fs:ran:${path}?${query}`;

/** Remember (for this browser tab) that the person pressed Search for this exact query. */
export function markPressed(path: string, query: string) {
  try { sessionStorage.setItem(ranKey(path, query), '1'); } catch {}
}

/** Searches only run after the Search button was pressed for that query in this tab (never just from a restored form or a link). */
export function wasPressed(path: string, query: string): boolean {
  try { return sessionStorage.getItem(ranKey(path, query)) === '1'; } catch { return false; }
}
