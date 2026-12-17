'use client';
import { useState, useSyncExternalStore } from 'react';
import { markPressed, wasPressed } from './rememberSearch';

/**
 * Searches cost Google Flights quota, so a page only fetches once Search was pressed for the
 * current query. Returns whether to fetch, and `press(query)` to call from the Search button.
 */
export function usePressedSearch(path: string, query: string) {
  const [, bump] = useState(0);
  const hydrated = useSyncExternalStore(() => () => {}, () => true, () => false);
  const pressed = hydrated && !!query && wasPressed(path, query);
  const press = (q: string) => { markPressed(path, q); bump((n) => n + 1); };
  return { pressed, press };
}
