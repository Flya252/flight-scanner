'use client';
import { useQuery } from '@/lib/useQuery';
import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { AirportInput } from '@/components/AirportInput';
import { FareSummary, SourceBadge } from '@/components/FareCard';
import type { FareOption, PairError } from '@/lib/types';
import type { Place } from '@/lib/airports';
import { money, plusDays } from '@/lib/format';

type Option = { hub: string; leg1: FareOption; leg2: FareOption; nights: number; total: number };
type Resp = { options: Option[]; hubsSearched: string[]; errors: PairError[]; places: Record<string, Place>; demo: boolean };

function StopoverPage() {
  const sp = useSearchParams();
  const router = useRouter();
  const [from, setFrom] = useState<string[]>(sp.get('from') ? [sp.get('from')!] : ['BNE']);
  const [to, setTo] = useState<string[]>(sp.get('to') ? [sp.get('to')!] : []);
  const [depart, setDepart] = useState(sp.get('depart') ?? plusDays(30));
  const [arriveBy, setArriveBy] = useState(sp.get('arriveBy') ?? plusDays(40));
  const [flex, setFlex] = useState(Number(sp.get('flex') ?? 2));
  const [minNights, setMin] = useState(Number(sp.get('minNights') ?? 2));
  const [maxNights, setMax] = useState(Number(sp.get('maxNights') ?? 5));
  const [formError, setError] = useState<string | null>(null);

  const query = sp.toString();
  const q = useQuery<Resp>(sp.get('from') && sp.get('to') ? `/api/stopover?${query}` : null);
  const data = q.data ?? null;
  const loading = q.loading;
  const error = formError ?? q.error ?? null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (from.length !== 1 || to.length !== 1) { setError('Pick one From and one To airport.'); return; }
    const p = new URLSearchParams({
      from: from[0], to: to[0], depart, arriveBy, flex: String(flex), minNights: String(minNights), maxNights: String(maxNights),
    });
    router.push(`/stopover?${p}`);
  };

  const places = data?.places ?? {};
  const city = (c: string) => places[c]?.city ?? c;

  return (
    <>
      <h1>Stopover finder</h1>
      <p className="subtitle">Keep your travel dates, add a cheap stop somewhere nice on the way.</p>
      <form className="card stack" onSubmit={submit}>
        <div className="row">
          <AirportInput label="From" value={from} onChange={setFrom} max={1} />
          <AirportInput label="To" value={to} onChange={setTo} max={1} />
        </div>
        <div className="row">
          <label className="field"><span>Leave</span><input type="date" value={depart} onChange={(e) => setDepart(e.target.value)} required /></label>
          <label className="field"><span>Arrive by</span><input type="date" value={arriveBy} min={depart} onChange={(e) => setArriveBy(e.target.value)} required /></label>
          <label className="field"><span>Flexible</span>
            <select value={flex} onChange={(e) => setFlex(Number(e.target.value))}>
              {[0, 1, 2, 3, 5, 7].map((n) => <option key={n} value={n}>{n ? `± ${n} days` : 'Exact dates'}</option>)}
            </select>
          </label>
          <label className="field"><span>Stop for (nights)</span>
            <div className="row" style={{ gap: 6, flexWrap: 'nowrap', alignItems: 'center' }}>
              <input type="number" min={1} max={30} value={minNights} onChange={(e) => setMin(Number(e.target.value))} style={{ width: 70 }} />
              <span className="muted">to</span>
              <input type="number" min={1} max={30} value={maxNights} onChange={(e) => setMax(Number(e.target.value))} style={{ width: 70 }} />
            </div>
          </label>
          <button className="primary" disabled={loading}>{loading ? 'Finding…' : 'Find stopovers'}</button>
        </div>
      </form>

      {error && <p className="error" style={{ marginTop: 16 }}>{error}</p>}
      {data?.demo && <p className="banner" style={{ marginTop: 16 }}>Demo data: these prices are made up until the Travelpayouts key is added.</p>}
      {data && data.errors.length > 0 && (
        <p className="banner" style={{ marginTop: 8 }}>Some routes didn&apos;t load ({data.errors.map((e) => e.pair).join(', ')}), so results may be incomplete.</p>
      )}
      {data && (
        <p className="banner" style={{ marginTop: 8 }}>
          These are two separate tickets. If your first flight is late, the second airline won&apos;t rebook you, so leave a buffer.
          Prices were found recently and may change.
        </p>
      )}

      <div className="results">
        {data?.options.map((o) => (
          <div className="card stack" key={o.hub}>
            <div className="hub-title">
              <h2>{city(o.hub)} <span className="muted small">{o.hub} · {places[o.hub]?.country} · {o.nights} nights</span></h2>
              <div className="price" style={{ fontSize: '1.35rem', fontWeight: 700 }}>{money(o.total)}</div>
            </div>
            <div className="legs">
              {[o.leg1, o.leg2].map((leg, i) => (
                <div className="leg stack" key={i} style={{ gap: 6 }}>
                  <FareSummary f={leg} places={places} />
                  <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                    <span><strong>{money(leg.price)}</strong> <SourceBadge f={leg} /></span>
                    <a className="book" href={leg.bookingUrl} target="_blank" rel="noopener noreferrer">View deal</a>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
        {data && !data.options.length && (
          <p className="muted">
            No stopover combos found in recent prices ({data.hubsSearched.length} stopover cities checked). Try more flexible dates or a wider range of nights.
          </p>
        )}
      </div>
    </>
  );
}

export default function Page() {
  return <Suspense><StopoverPage /></Suspense>;
}
