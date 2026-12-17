'use client';
import { useQuery } from '@/lib/useQuery';
import { Suspense, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { AirportInput } from '@/components/AirportInput';
import { FareCard } from '@/components/FareCard';
import { LiveCheckButton, useLiveQuota } from '@/components/LiveCheck';
import type { FareOption, PairError } from '@/lib/types';
import type { Place } from '@/lib/airports';
import { airlineName } from '@/lib/airlines';
import { plusDays } from '@/lib/format';

type Resp = { results: FareOption[]; errors: PairError[]; places: Record<string, Place>; demo: boolean };
const split = (s: string | null) => (s ? s.split(',').filter(Boolean) : []);

function SearchPage() {
  const sp = useSearchParams();
  const router = useRouter();
  const [from, setFrom] = useState<string[]>(split(sp.get('from')).length ? split(sp.get('from')) : ['BNE']);
  const [to, setTo] = useState<string[]>(split(sp.get('to')));
  const [depart, setDepart] = useState(sp.get('depart') ?? plusDays(14));
  const [ret, setRet] = useState(sp.get('return') ?? '');
  const [flex, setFlex] = useState(Number(sp.get('flex') ?? 0));
  const [direct, setDirect] = useState(sp.get('direct') === '1');

  const [liveFor, setLiveFor] = useState<{ query: string; fares: FareOption[] }>({ query: '', fares: [] });
  const [formError, setError] = useState<string | null>(null);
  const [sort, setSort] = useState<'price' | 'duration' | 'date'>('price');
  const [maxStops, setMaxStops] = useState(99);
  const [airline, setAirline] = useState('');
  const quota = useLiveQuota();

  const query = sp.toString();
  const q = useQuery<Resp>(sp.get('from') && sp.get('to') && sp.get('depart') ? `/api/search?${query}` : null);
  const data = q.data ?? null;
  const loading = q.loading;
  const error = formError ?? q.error ?? null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!from.length || !to.length) { setError('Add at least one From and one To airport.'); return; }
    const p = new URLSearchParams({ from: from.join(','), to: to.join(','), depart, flex: String(flex) });
    if (ret) p.set('return', ret);
    if (direct) p.set('direct', '1');
    router.push(`/?${p}`);
  };

  const all = useMemo(
    () => [...(liveFor.query === query ? liveFor.fares : []), ...(data?.results ?? [])],
    [liveFor, query, data],
  );
  const airlines = useMemo(() => [...new Set(all.map((f) => f.airline))].sort(), [all]);
  const shown = useMemo(() => {
    const list = all.filter((f) => f.stops <= maxStops && (!airline || f.airline === airline));
    const key = (f: FareOption) => (sort === 'price' ? f.price : sort === 'duration' ? f.durationMin ?? 1e9 : Date.parse(f.departAt));
    return list.sort((a, b) => key(a) - key(b));
  }, [all, sort, maxStops, airline]);

  const searched = { from: split(sp.get('from')), to: split(sp.get('to')), depart: sp.get('depart') ?? '', ret: sp.get('return') ?? undefined };

  return (
    <>
      <h1>Search flights</h1>
      <p className="subtitle">Add several airports on either side to search them all at once.</p>
      <form className="card stack" onSubmit={submit}>
        <div className="row">
          <AirportInput label="From" value={from} onChange={setFrom} />
          <AirportInput label="To" value={to} onChange={setTo} />
        </div>
        <div className="row">
          <label className="field"><span>Depart</span><input type="date" value={depart} onChange={(e) => setDepart(e.target.value)} required /></label>
          <label className="field"><span>Return (optional)</span><input type="date" value={ret} min={depart} onChange={(e) => setRet(e.target.value)} /></label>
          <label className="field"><span>Flexible</span>
            <select value={flex} onChange={(e) => setFlex(Number(e.target.value))}>
              <option value={0}>Exact dates</option><option value={1}>± 1 day</option><option value={2}>± 2 days</option><option value={3}>± 3 days</option>
            </select>
          </label>
          <label className="check"><input type="checkbox" checked={direct} onChange={(e) => setDirect(e.target.checked)} /> Direct only</label>
          <button className="primary" disabled={loading}>{loading ? 'Searching…' : 'Search'}</button>
        </div>
      </form>

      {error && <p className="error" style={{ marginTop: 16 }}>{error}</p>}
      {data?.demo && <p className="banner" style={{ marginTop: 16 }}>Demo data: these prices are made up until the Travelpayouts key is added.</p>}
      {data && data.errors.length > 0 && (
        <p className="banner" style={{ marginTop: 8 }}>Couldn&apos;t load {data.errors.map((e) => e.pair).join(', ')}. Showing the rest.</p>
      )}

      {data && (
        <div className="toolbar">
          <span className="muted">{shown.length} flights</span>
          <div className="row" style={{ alignItems: 'center' }}>
            <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label="Sort">
              <option value="price">Cheapest</option><option value="duration">Fastest</option><option value="date">Earliest</option>
            </select>
            <select value={maxStops} onChange={(e) => setMaxStops(Number(e.target.value))} aria-label="Stops">
              <option value={99}>Any stops</option><option value={1}>Up to 1 stop</option><option value={0}>Direct</option>
            </select>
            <select value={airline} onChange={(e) => setAirline(e.target.value)} aria-label="Airline">
              <option value="">All airlines</option>
              {airlines.map((a) => <option key={a} value={a}>{airlineName(a)}</option>)}
            </select>
            {searched.to.length === 1 && (
              <LiveCheckButton from={searched.from} to={searched.to[0]} depart={searched.depart} ret={searched.ret} quota={quota}
                onResult={(f) => setLiveFor({ query, fares: f })} />
            )}
          </div>
        </div>
      )}

      <div className="results">
        {shown.map((f) => <FareCard key={f.id} f={f} places={data?.places ?? {}} />)}
        {data && !shown.length && !loading && (
          <p className="muted">No recent prices for this search. Try flexible dates, more airports, or a live price check.</p>
        )}
      </div>
    </>
  );
}

export default function Page() {
  return <Suspense><SearchPage /></Suspense>;
}
