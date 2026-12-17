'use client';
import { useEffect, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import type { Usage } from '@/lib/providers/serpapi';

/** Top-right counter of this month's Google Flights searches. Refreshes after each page or search change. */
export function UsageBadge() {
  const path = usePathname();
  const sp = useSearchParams();
  const [u, setU] = useState<Usage | null>(null);
  const key = `${path}?${sp}`;
  useEffect(() => {
    let off = false;
    // Give the page's own search a moment to finish so the count includes it.
    const t = setTimeout(() => {
      fetch('/api/usage', { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => !off && d && setU(d))
        .catch(() => {});
    }, 2500);
    const onBook = () => setTimeout(() => fetch('/api/usage', { cache: 'no-store' }).then((r) => r.json()).then((d) => !off && setU(d)).catch(() => {}), 2500);
    window.addEventListener('fs:searched', onBook);
    return () => { off = true; clearTimeout(t); window.removeEventListener('fs:searched', onBook); };
  }, [key]);
  if (!u) return null;
  const pct = u.total ? Math.min(100, Math.round((u.used / u.total) * 100)) : 0;
  const low = u.left <= Math.max(10, u.total * 0.1);
  return (
    <div className={`usage${low ? ' low' : ''}`} title={`${u.used} of ${u.total} Google Flights searches used this month`}>
      <span className="usage-text"><strong>{u.left}</strong> <span className="usage-of">/ {u.total} left</span></span>
      <span className="usage-bar" aria-hidden="true"><span style={{ width: `${100 - pct}%` }} /></span>
    </div>
  );
}
