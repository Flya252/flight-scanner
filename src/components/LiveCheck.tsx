'use client';
import { useEffect, useState } from 'react';
import type { FareOption } from '@/lib/types';
import { getJson } from '@/lib/format';
import { Icon } from './Icon';

/** Shared state for SerpApi quota: fetched once per page. */
export function useLiveQuota() {
  const [left, setLeft] = useState<number | null>(null);
  const [unavailable, setUnavailable] = useState<string | null>(null);
  useEffect(() => {
    getJson<{ searchesLeft: number; reason?: string }>('/api/live')
      .then((r) => {
        setLeft(r.searchesLeft);
        if (r.reason) setUnavailable(r.reason);
      })
      .catch((e: Error) => setUnavailable(e.message));
  }, []);
  return { left, setLeft, unavailable };
}

export function LiveCheckButton({
  from,
  to,
  depart,
  ret,
  quota,
  onResult,
}: {
  from: string[];
  to: string;
  depart: string;
  ret?: string;
  quota: ReturnType<typeof useLiveQuota>;
  onResult: (fares: FareOption[]) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const disabled = busy || quota.unavailable !== null || quota.left === null || quota.left <= 0;
  const title = quota.unavailable ?? (quota.left === 0 ? 'No free live checks left this month' : `${quota.left ?? '…'} free live checks left this month`);

  const run = async () => {
    setBusy(true);
    setErr(null);
    try {
      const r = await getJson<{ fares: FareOption[]; searchesLeft: number }>('/api/live', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ from: from.join(','), to, depart, return: ret }),
      });
      quota.setLeft(r.searchesLeft);
      onResult(r.fares);
    } catch (e) {
      setErr((e as Error).message);
      quota.setLeft(0);
    } finally {
      setBusy(false);
    }
  };

  return (
    <span className="live-wrap">
      <button type="button" className="live-btn" onClick={run} disabled={disabled} title={title}>
        <Icon name="bolt" size={15} />
        {busy ? 'Checking…' : 'Check live price'}
      </button>
      {err && <span className="error small">{err}</span>}
    </span>
  );
}
