'use client';
import { useQuery } from '@/lib/useQuery';
import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AirportInput } from '@/components/AirportInput';
import type { FareOption, PairError } from '@/lib/types';
import type { Place } from '@/lib/airports';
import { airlineName } from '@/lib/airlines';
import { fmtDate, money, stopsLabel } from '@/lib/format';

type Dest = { destination: string; cheapest: FareOption; fareCount: number };
type Resp = { destinations: Dest[]; errors: PairError[]; places: Record<string, Place>; demo: boolean };
const WINDOWS = [30, 60, 90] as const;

function ExplorePage() {
  const sp = useSearchParams();
  const router = useRouter();
  const [from, setFrom] = useState<string[]>(sp.get('from')?.split(',').filter(Boolean) ?? ['BNE']);
  const [days, setDays] = useState<number>(Number(sp.get('days') ?? 30));
  const [direct, setDirect] = useState(sp.get('direct') === '1');
  const [country, setCountry] = useState('');
  const [formError, setError] = useState<string | null>(null);

  const query = sp.toString();
  const q = useQuery<Resp>(sp.get('from') ? `/api/explore?${query}` : null);
  const data = q.data ?? null;
  const loading = q.loading;
  const error = formError ?? q.error ?? null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!from.length) { setError('Add at least one From airport.'); return; }
    const p = new URLSearchParams({ from: from.join(','), days: String(days) });
    if (direct) p.set('direct', '1');
    router.push(`/explore?${p}`);
  };

  const places = data?.places ?? {};
  const countries = [...new Set((data?.destinations ?? []).map((d) => places[d.destination]?.country).filter(Boolean))].sort() as string[];
  const rows = (data?.destinations ?? []).filter((d) => !country || places[d.destination]?.country === country);

  return (
    <>
      <h1>Explore</h1>
      <p className="subtitle">Everywhere you can fly from your airports, cheapest first.</p>
      <form className="card stack" onSubmit={submit}>
        <div className="row">
          <AirportInput label="From" value={from} onChange={setFrom} />
          <div className="field">
            <span>Next</span>
            <div className="seg">
              {WINDOWS.map((w) => (
                <button type="button" key={w} className={days === w ? 'on' : ''} onClick={() => setDays(w)}>{w} days</button>
              ))}
            </div>
          </div>
          <label className="check"><input type="checkbox" checked={direct} onChange={(e) => setDirect(e.target.checked)} /> Direct only</label>
          <button className="primary" disabled={loading}>{loading ? 'Exploring…' : 'Explore'}</button>
        </div>
      </form>

      {error && <p className="error" style={{ marginTop: 16 }}>{error}</p>}
      {data?.demo && <p className="banner" style={{ marginTop: 16 }}>Demo data: these prices are made up until the Travelpayouts key is added.</p>}

      {data && data.errors.length > 0 && (
        <p className="banner" style={{ marginTop: 8 }}>Couldn&apos;t load prices from {data.errors.map((e) => e.pair).join(', ')}. Showing the rest.</p>
      )}
      {data && (
        <>
          <div className="toolbar">
            <span className="muted">{rows.length} destinations · prices found recently, one way</span>
            <select value={country} onChange={(e) => setCountry(e.target.value)} aria-label="Country">
              <option value="">All countries</option>
              {countries.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
          <div className="card" style={{ marginTop: 12, padding: 0, overflowX: 'auto' }}>
            <table className="list">
              <thead><tr><th>Destination</th><th>Cheapest date</th><th>Airline</th><th>From</th><th style={{ textAlign: 'right' }}>Price</th><th></th></tr></thead>
              <tbody>
                {rows.map(({ destination, cheapest: f }) => {
                  const date = f.departAt.slice(0, 10);
                  const search = new URLSearchParams({ from: sp.get('from') ?? f.origin, to: destination, depart: date, flex: '3' });
                  return (
                    <tr key={destination}>
                      <td><strong>{places[destination]?.city ?? destination}</strong> <span className="muted small">{destination} · {places[destination]?.country}</span></td>
                      <td>{fmtDate(f.departAt)}</td>
                      <td>{airlineName(f.airline)} <span className="muted small">{stopsLabel(f.stops)}</span></td>
                      <td>{f.origin}</td>
                      <td className="num">{money(f.price)}</td>
                      <td><Link href={`/?${search}`}>See dates →</Link></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {!rows.length && <p className="muted" style={{ padding: 16 }}>No recent prices found for this window.</p>}
          </div>
        </>
      )}
    </>
  );
}

export default function Page() {
  return <Suspense><ExplorePage /></Suspense>;
}
