'use client';
import { RememberedSearch } from '@/components/RememberedSearch';
import { useQuery } from '@/lib/useQuery';
import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { AirportInput } from '@/components/AirportInput';
import { DateInput } from '@/components/DateInput';
import { FareSummary, SourceBadge } from '@/components/FareCard';
import type { FareOption, PairError } from '@/lib/types';
import type { Place } from '@/lib/airports';
import { money, plusDays } from '@/lib/format';
import { PageHero, Skeleton, EmptyState } from '@/components/PageHero';
import { Icon } from '@/components/Icon';

type Option = { hub: string; leg1: FareOption; leg2: FareOption; nights: number; total: number };
type Resp = { options: Option[]; hubsSearched: string[]; errors: PairError[]; places: Record<string, Place>; demo: boolean };

function StopoverPage() {
  const sp = useSearchParams();
  const router = useRouter();
  const [from, setFrom] = useState<string[]>(sp.get('from') ? [sp.get('from')!] : []);
  const [to, setTo] = useState<string[]>(sp.get('to') ? [sp.get('to')!] : []);
  const [depart, setDepart] = useState(sp.get('depart') ?? plusDays(30));
  const [arriveBy, setArriveBy] = useState(sp.get('arriveBy') ?? plusDays(40));
  const [flex, setFlex] = useState(Number(sp.get('flex') ?? 2));
  const [minNights, setMin] = useState(Number(sp.get('minNights') ?? 2));
  const [maxNights, setMax] = useState(Number(sp.get('maxNights') ?? 5));
  const [formError, setError] = useState<string | null>(null);

  const query = sp.toString();
  const q = useQuery<Resp>(sp.get('from') && sp.get('to') && sp.get('depart') && sp.get('arriveBy') ? `/api/stopover?${query}` : null);
  const data = q.data ?? null;
  const loading = q.loading;
  const error = formError ?? q.error ?? null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (from.length !== 1 || to.length !== 1) { setError('Pick one From and one To airport.'); return; }
    if (!depart || !arriveBy) { setError('Pick your leave and arrive-by dates.'); return; }
    const p = new URLSearchParams({
      from: from[0], to: to[0], depart, arriveBy, flex: String(flex), minNights: String(minNights), maxNights: String(maxNights),
    });
    router.push(`/stopover?${p}`);
  };

  const places = data?.places ?? {};
  const city = (c: string) => places[c]?.city ?? c;

  return (
    <>
      <PageHero title="Find a stopover" subtitle="Keep your travel dates and add a cheap few nights somewhere nice on the way.">
        <form className="card search-card" onSubmit={submit}>
          <div className="form-grid two">
            <AirportInput label="From" value={from} onChange={setFrom} max={1} />
            <AirportInput label="To" value={to} onChange={setTo} max={1} placeholder="City or code, e.g. LHR" />
          </div>
          <div className="form-grid four">
            <DateInput label="Leave" value={depart} onChange={(v) => { setDepart(v); if (arriveBy < v) setArriveBy(''); }} />
            <DateInput label="Arrive by" value={arriveBy} min={depart} onChange={setArriveBy} rangeStart={depart} />
            <label className="field"><span>Flexible</span>
              <select value={flex} onChange={(e) => setFlex(Number(e.target.value))}>
                {[0, 1, 2, 3, 5, 7].map((n) => <option key={n} value={n}>{n ? `± ${n} days` : 'Exact dates'}</option>)}
              </select>
            </label>
            <div className="field"><span>Stop for (nights)</span>
              <div className="nights">
                <input type="number" min={1} max={30} value={minNights} onChange={(e) => setMin(Number(e.target.value))} aria-label="Fewest nights" />
                <span className="muted">to</span>
                <input type="number" min={1} max={30} value={maxNights} onChange={(e) => setMax(Number(e.target.value))} aria-label="Most nights" />
              </div>
            </div>
          </div>
          <div className="form-actions">
            <button className="primary" disabled={loading}><Icon name="pin" size={18} />{loading ? 'Finding…' : 'Find stopovers'}</button>
          </div>
        </form>
      </PageHero>

      <div className="container page-body">
        {error && <p className="alert error-box">{error}</p>}
        {data?.demo && <p className="alert"><Icon name="info" size={16} />Demo data: these prices are made up until the Travelpayouts key is added.</p>}
        {data && data.errors.length > 0 && (
          <p className="alert">Some routes didn&apos;t load ({data.errors.map((e) => e.pair).join(', ')}), so results may be incomplete.</p>
        )}
        {data && (
          <p className="alert warn">
            <Icon name="info" size={16} />
            <span>These are two separate tickets. If your first flight is late, the second airline won&apos;t rebook you, so leave a buffer.
            Prices were found recently and may change.</span>
          </p>
        )}

        {loading && !data && <Skeleton count={3} tall />}
        <div className={`results${loading ? ' dim' : ''}`}>
          {data?.options.map((o, i) => (
            <div className={`card stop${i === 0 ? ' best' : ''}`} key={o.hub}>
              {i === 0 && data.options.length > 1 && <span className="ribbon">Best value</span>}
              <div className="stop-head">
                <div>
                  <h2>{city(o.hub)}</h2>
                  <div className="muted small">{places[o.hub]?.country} · {o.nights} {o.nights === 1 ? 'night' : 'nights'} there</div>
                </div>
                <div className="price-block">
                  <div className="price">{money(o.total)}</div>
                  <span className="muted small">total, both flights</span>
                </div>
              </div>
              <div className="stop-route" aria-hidden="true">
                <span className="code">{o.leg1.origin}</span>
                <span className="line"><Icon name="plane" size={14} className="line-plane" /></span>
                <span className="code hub">{o.hub}<small>{o.nights}n</small></span>
                <span className="line"><Icon name="plane" size={14} className="line-plane" /></span>
                <span className="code">{o.leg2.destination}</span>
              </div>
              <div className="legs">
                {[o.leg1, o.leg2].map((leg, j) => (
                  <div className="leg" key={j}>
                    <div className="leg-label small">Flight {j + 1}</div>
                    <FareSummary f={leg} places={places} />
                    <div className="leg-foot">
                      <span className="leg-price">{money(leg.price)} <SourceBadge f={leg} /></span>
                      <a className="book" href={leg.bookingUrl} target="_blank" rel="noopener sponsored">View deal <Icon name="arrow" size={16} /></a>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
          {data && !data.options.length && (
            <EmptyState title="No stopover combos found">
              We checked {data.hubsSearched.length} stopover cities. Try more flexible dates or a wider range of nights.
            </EmptyState>
          )}
        </div>
      </div>
    </>
  );
}

export default function Page() {
  return <RememberedSearch><StopoverPage /></RememberedSearch>;
}
