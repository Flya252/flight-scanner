'use client';
import { Suspense, useEffect, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { restorableQuery } from '@/lib/rememberSearch';
import { plusDays } from '@/lib/format';

const keyFor = (path: string) => `fs:last-search:${path}`;

function Inner({ children }: { children: React.ReactNode }) {
  const sp = useSearchParams();
  const path = usePathname();
  const router = useRouter();
  const query = sp.toString();
  // On a bare visit, wait one tick to see if there's a saved search to bring back.
  const [blankOk, setBlankOk] = useState(false);

  useEffect(() => {
    if (query) {
      try { localStorage.setItem(keyFor(path), query); } catch {}
      return;
    }
    let saved: string | null = null;
    try { saved = restorableQuery(localStorage.getItem(keyFor(path)), plusDays(0)); } catch {}
    if (saved) router.replace(`${path}?${saved}`);
    // Reading localStorage can only happen after mount, so this state update has to live here.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    else setBlankOk(true);
  }, [query, path, router]);

  if (!query && !blankOk) return null;
  // Remount the page once when moving from a bare URL to a search, so the form picks up its values.
  return <div key={query ? 'search' : 'blank'} style={{ display: 'contents' }}>{children}</div>;
}

export function RememberedSearch({ children }: { children: React.ReactNode }) {
  return <Suspense><Inner>{children}</Inner></Suspense>;
}
