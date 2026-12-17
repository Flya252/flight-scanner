'use client';
import { useEffect, useState } from 'react';
import { getJson } from './format';

/** Fetch JSON for a URL (null = don't fetch). Keeps the last data while a new URL loads. */
export function useQuery<T>(url: string | null) {
  const [state, setState] = useState<{ url: string | null; data?: T; error?: string }>({ url: null });
  useEffect(() => {
    if (!url) return;
    let cancelled = false;
    getJson<T>(url)
      .then((data) => !cancelled && setState({ url, data }))
      .catch((e: Error) => !cancelled && setState({ url, error: e.message }));
    return () => {
      cancelled = true;
    };
  }, [url]);
  const current = state.url === url;
  return {
    data: state.error && current ? undefined : state.data,
    error: current ? state.error : undefined,
    loading: !!url && !current,
  };
}
