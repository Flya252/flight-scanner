'use client';
import { RememberedSearch } from '@/components/RememberedSearch';
import { useQuery } from '@/lib/useQuery';
import { usePressedSearch } from '@/lib/usePressedSearch';
import { SearchingOverlay } from '@/components/PageHero';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AirportInput } from '@/components/AirportInput';
import { ToggleField } from '@/components/DateInput';
import type { FareOption, PairError } from '@/lib/types';
import type { Place } from '@/lib/airports';
import { airlineName } from '@/lib/airlines';
import { fmtDate, money, stopsLabel } from '@/lib/format';
import { PageHero, Skeleton, EmptyState } from '@/components/PageHero';
import { Icon } from '@/components/Icon';
import { EXPLORE_DATES, exploreAsks, MAX_EXPLORE_DAYS, type ExploreDepth } from '@/lib/exploreWindow';
import { todayIso } from '@/lib/dates';

const TINTS = [
  ['#0ea5e9', '#2563eb'], ['#f97316', '#db2777'], ['#10b981', '#0891b2'], ['#8b5cf6', '#4f46e5'],
  ['#f59e0b', '#ea580c'], ['#06b6d4', '#0d9488'], ['#ec4899', '#9333ea'], ['#22c55e', '#15803d'],
];
const tint = (code: string) => {
  let h = 0;
  for (const ch of code) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const [a, b] = TINTS[h % TINTS.length];
  return `linear-gradient(135deg, ${a}, ${b})`;
};

type Dest = { destination: string; cheapest: FareOption; fareCount: number };
type Resp = { destinations: Dest[]; errors: PairError[]; places: Record<string, Place> };
const WINDOWS = [7, 30, 60, 90] as const;

function ExplorePage() {
  const sp = useSearchParams();
  const router = useRouter();
  const [from, setFrom] = useState<string[]>(sp.get('from')?.split(',').filter(Boolean) ?? []);
  const [days, setDays] = useState<number>(Number(sp.get('days') ?? 30));
  const [custom, setCustom] = useState(WINDOWS.includes(Number(sp.get('days') ?? 30) as never) ? '' : String(sp.get('days')));
  const [direct, setDirect] = useState(sp.get('direct') === '1');
  const [depth, setDepth] = useState<ExploreDepth>(sp.get('depth') === 'thorough' ? 'thorough' : 'quick');
  const [country, setCountry] = useState('');
  const [formError, setError] = useState<string | null>(null);

  const query = sp.toString();
  const { pressed, press } = usePressedSearch('/explore', query);
  const q = useQuery<Resp>(pressed && (sp.get('from')) ? `/api/explore?${query}` : null);
  const data = q.data ?? null;
  const loading = q.loading;
  const error = formError ?? q.error ?? null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!from.length) { setError('Add at least one From airport.'); return; }
    if (!Number.isInteger(days) || days < 1 || days > MAX_EXPLORE_DAYS) { setError(`Pick between 1 and ${MAX_EXPLORE_DAYS} days.`); return; }
    setError(null);
    const p = new URLSearchParams({ from: from.join(','), days: String(days) });
    if (direct) p.set('direct', '1');
    if (depth === 'thorough') p.set('depth', 'thorough');
    press(p.toString());
    router.push(`/explore?${p}`);
  };

  const places = data?.places ?? {};
  const countryOf = (d: Dest) => places[d.destination]?.country ?? d.cheapest.destCountry ?? '';
  const countries = [...new Set((data?.destinations ?? []).map(countryOf).filter(Boolean))].sort();
  const rows = (data?.destinations ?? []).filter((d) => !country || countryOf(d) === country);

  return (
    <>
      <PageHero kicker="Cheapest places to go" title="Explore anywhere" subtitle="Every place you can fly from your airports, cheapest first.">
        <form className="card search-card" onSubmit={submit}>
          <div className="form-grid explore">
            <AirportInput label="From" value={from} onChange={setFrom} />
            <div className="field">
              <span>Travel in the next</span>
              <div className="seg" role="group" aria-label="Time window">
                {WINDOWS.map((w) => (
                  <button type="button" key={w} className={days === w && !custom ? 'on' : ''} aria-pressed={days === w && !custom} onClick={() => { setDays(w); setCustom(''); }}>{w} days</button>
                ))}
                <label className={`seg-custom${custom ? ' on' : ''}`}>
                  <input type="number" inputMode="numeric" min={1} max={MAX_EXPLORE_DAYS} placeholder="Other" value={custom} aria-label="Number of days"
                    onChange={(e) => { setCustom(e.target.value); if (e.target.value) setDays(Number(e.target.value)); }} />
                  {custom && <span>days</span>}
                </label>
              </div>
              <div className="depth" role="group" aria-label="How many dates to check">
                {(['quick', 'thorough'] as const).map((d) => (
                  <button type="button" key={d} className={depth === d ? 'on' : ''} aria-pressed={depth === d} onClick={() => setDepth(d)}>
                    {d === 'quick' ? 'Quick' : 'Thorough'}
                    <small>{d === 'quick' ? `${EXPLORE_DATES.quick} dates` : `${EXPLORE_DATES.thorough} dates`}</small>
                  </button>
                ))}
              </div>
              {days >= 1 && days <= MAX_EXPLORE_DAYS && (
                <small className="muted field-hint">
                  Checks {exploreAsks(days, todayIso(), depth).length === days ? 'every day' : `${exploreAsks(days, todayIso(), depth).length} dates spread across the ${days} days`}.
                  {' '}Uses {Math.max(1, from.length) * exploreAsks(days, todayIso(), depth).length} of your free searches.
                </small>
              )}
            </div>
            <ToggleField label="Direct only" checked={direct} onChange={setDirect} />
            <div className="field form-submit">
              <button className="primary" disabled={loading}><Icon name="globe" size={18} />{loading ? 'Exploring…' : 'Explore'}</button>
            </div>
          </div>
        </form>
      </PageHero>

      <div className="container page-body">
        {error && <p className="alert error-box">{error}</p>}
        {data && data.errors.length > 0 && (
          <p className="alert">Couldn&apos;t load prices from {data.errors.map((e) => e.pair).join(', ')}. Showing the rest.</p>
        )}

        {loading && <SearchingOverlay title="Exploring" note="Checking several dates. This can take up to 20 seconds." />}
        {loading && !data && <Skeleton count={6} tall />}
        {data && (
          <>
            <div className="toolbar">
              <div className="toolbar-count">
                <strong>{rows.length} destinations</strong>
                <span className="muted"> · cheapest one-week return trips. Tap a place for one-way prices.</span>
              </div>
              <div className="filters">
                <select className="pill" value={country} onChange={(e) => setCountry(e.target.value)} aria-label="Country">
                  <option value="">All countries</option>
                  {countries.map((c) => <option key={c}>{c}</option>)}
                </select>
              </div>
            </div>
            <div className={`dest-grid${loading ? ' dim' : ''}`}>
              {rows.map(({ destination, cheapest: f }, i) => {
                const date = f.departAt.slice(0, 10);
                const search = new URLSearchParams({ from: sp.get('from') ?? f.origin, to: destination, depart: date, flex: '1' });
                return (
                  <Link key={destination} href={`/?${search}`} className="dest">
                    <div className="dest-top" style={{ background: tint(destination) }}>
                      {f.image && <img src={f.image} alt="" loading="lazy" className="dest-img" />}
                      <span className="dest-code">{destination}</span>
                      {i === 0 && !country && <span className="ribbon light">Cheapest</span>}
                    </div>
                    <div className="dest-body">
                      <div className="dest-head">
                        <div>
                          <div className="dest-city">{places[destination]?.city ?? f.destCity ?? destination}</div>
                          <div className="muted small">{countryOf({ destination, cheapest: f, fareCount: 1 })}</div>
                        </div>
                        <div className="dest-price"><span className="muted small">from</span>{money(f.price)}</div>
                      </div>
                      <div className="dest-meta small muted">
                        <span><Icon name="calendar" size={13} />{fmtDate(f.departAt)}{f.returnAt ? ` – ${fmtDate(f.returnAt)}` : ''}</span>
                        <span>{airlineName(f.airline)} · {stopsLabel(f.stops)} · from {f.origin}</span>
                      </div>
                      <span className="dest-cta">See one-way flights <Icon name="arrow" size={15} /></span>
                    </div>
                  </Link>
                );
              })}
            </div>
            {!rows.length && <EmptyState title="No recent prices found for this window">Try a longer window or turn off Direct only.</EmptyState>}
          </>
        )}
      </div>
    </>
  );
}

export default function Page() {
  return <RememberedSearch><ExplorePage /></RememberedSearch>;
}
