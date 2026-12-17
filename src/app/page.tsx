'use client';
import { RememberedSearch } from '@/components/RememberedSearch';
import { useQuery } from '@/lib/useQuery';
import { usePressedSearch } from '@/lib/usePressedSearch';
import { SearchingOverlay } from '@/components/PageHero';
import { useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { AirportInput, EVERYWHERE } from '@/components/AirportInput';
import { DateInput, ToggleField } from '@/components/DateInput';
import { FareCard } from '@/components/FareCard';
import { GroupedResults } from '@/components/GroupedResults';
import { BookingSites, Itinerary } from '@/components/FlightDetails';
import type { FareOption, PairError } from '@/lib/types';
import type { Place } from '@/lib/airports';
import { airlineName } from '@/lib/airlines';
import { fmtDate, money, plusDays } from '@/lib/format';
import { PageHero, Skeleton, EmptyState } from '@/components/PageHero';
import { Icon } from '@/components/Icon';
import Link from 'next/link';

type Resp = { results: FareOption[]; errors: PairError[]; places: Record<string, Place> };
const split = (s: string | null) => (s ? s.split(',').filter(Boolean) : []);

function SearchPage() {
  const sp = useSearchParams();
  const router = useRouter();
  const [from, setFrom] = useState<string[]>(split(sp.get('from')).length ? split(sp.get('from')) : []);
  const [to, setTo] = useState<string[]>(split(sp.get('to')));
  const [depart, setDepart] = useState(sp.get('depart') ?? plusDays(14));
  const [ret, setRet] = useState(sp.get('return') ?? '');
  const [flex, setFlex] = useState(Math.min(Number(sp.get('flex') ?? 0), 1));
  const [direct, setDirect] = useState(sp.get('direct') === '1');
  const [reach, setReach] = useState<'world' | 'near'>(sp.get('reach') === 'near' ? 'near' : 'world');

  const [formError, setError] = useState<string | null>(null);
  const [sort, setSort] = useState<'price' | 'duration' | 'date'>('price');
  const [maxStops, setMaxStops] = useState(99);
  const [airline, setAirline] = useState('');

  const query = sp.toString();
  const { pressed, press } = usePressedSearch('/', query);
  const q = useQuery<Resp>(pressed && (sp.get('from') && sp.get('to') && sp.get('depart')) ? `/api/search?${query}` : null);
  const data = q.data ?? null;
  const loading = q.loading;
  const error = formError ?? q.error ?? null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!from.length || !to.length) { setError('Add at least one From and one To airport.'); return; }
    if (!depart) { setError('Pick a departure date.'); return; }
    const p = new URLSearchParams({ from: from.join(','), to: to.join(','), depart, flex: String(flex) });
    if (ret) p.set('return', ret);
    if (direct) p.set('direct', '1');
    if (to[0] === EVERYWHERE && reach === 'near') p.set('reach', 'near');
    press(p.toString());
    router.push(`/?${p}`);
  };

  const all = useMemo(() => [...(data?.results ?? [])], [data]);
  const airlines = useMemo(() => [...new Set(all.map((f) => f.airline))].sort(), [all]);
  const shown = useMemo(() => {
    const list = all.filter((f) => f.stops <= maxStops && (!airline || f.airline === airline));
    const key = (f: FareOption) => (sort === 'price' ? f.price : sort === 'duration' ? f.durationMin ?? 1e9 : Date.parse(f.departAt));
    return list.sort((a, b) => key(a) - key(b));
  }, [all, sort, maxStops, airline]);

  const searched = { from: split(sp.get('from')), to: split(sp.get('to')), depart: sp.get('depart') ?? '', ret: sp.get('return') ?? undefined, direct: sp.get('direct') === '1' };

  const cheapest = shown.length ? Math.min(...shown.map((f) => f.price)) : null;
  const hasQuery = !!(sp.get('from') && sp.get('to') && sp.get('depart'));
  const everywhere = searched.to[0] === EVERYWHERE;
  const searchedFlex = Number(sp.get('flex') ?? 0);
  /** For Everywhere, say when a fare is outside the chosen dates (we look up to a week either side). */
  const dateNote = (f: FareOption) => {
    if (!everywhere || !searched.depart) return undefined;
    const diff = Math.round((Date.parse(f.departAt.slice(0, 10)) - Date.parse(searched.depart)) / 86_400_000);
    if (Math.abs(diff) <= searchedFlex) return undefined;
    const n = Math.abs(diff);
    return `${n} day${n === 1 ? '' : 's'} ${diff > 0 ? 'later' : 'earlier'}`;
  };

  return (
    <>
      <PageHero kicker="Live Google Flights prices" title="Where to next?" subtitle="Search several airports on each side at once, and see every fare side by side.">
        <form className="card search-card" onSubmit={submit}>
          <div className="form-grid two">
            <AirportInput label="From" value={from} onChange={setFrom} />
            <AirportInput label="To" value={to} onChange={setTo} placeholder="City, code or Everywhere" allowEverywhere />
          </div>
          <div className="form-grid five">
            <DateInput label="Depart" value={depart} onChange={(v) => { setDepart(v); if (ret && ret < v) setRet(''); }} />
            <DateInput label={<>Return <em>optional</em></>} value={ret} min={depart} onChange={setRet} optional placeholder="One way" rangeStart={depart} />
            <label className="field"><span>Flexible</span>
              <select value={flex} onChange={(e) => setFlex(Number(e.target.value))}>
                <option value={0}>Exact dates</option><option value={1}>± 1 day</option>
              </select>
            </label>
            <ToggleField label="Direct only" checked={direct} onChange={setDirect} />
            <div className="field form-submit">
              <button className="primary" disabled={loading}>
                <Icon name="search" size={18} />{loading ? 'Searching…' : 'Search flights'}
              </button>
            </div>
          </div>
          {to[0] === EVERYWHERE && (
            <div className="reach">
              <div className="seg depth" role="group" aria-label="How far to look">
                <button type="button" className={reach === 'world' ? 'on' : ''} aria-pressed={reach === 'world'} onClick={() => setReach('world')}>Whole world <small>6 searches</small></button>
                <button type="button" className={reach === 'near' ? 'on' : ''} aria-pressed={reach === 'near'} onClick={() => setReach('near')}>Nearby only <small>1 search</small></button>
              </div>
              <span className="muted small">{reach === 'world' ? 'Asks Google once for nearby places, then once each for Asia, Europe, North America, South America and Africa.' : 'Google only lists places near you, about 10 to 15 countries.'}</span>
            </div>
          )}
        </form>
      </PageHero>

      <div className="container page-body">
        {error && <p className="alert error-box">{error}</p>}
        {data && data.errors.length > 0 && (
          <p className="alert">Couldn&apos;t load {data.errors.map((e) => e.pair).join(', ')}. Showing the rest.</p>
        )}

        {data && everywhere && (
          <p className="alert info"><Icon name="globe" size={16} />{searched.ret ? 'The cheapest return trip to each place on your dates.' : 'Prices here are for a one-week return trip, as Google only gives return prices for Everywhere.'} Tap a country, then &quot;See every flight&quot; for exact {searched.ret ? '' : 'one-way '}prices.</p>
        )}
        {data && (
          <div className="toolbar">
            <div className="toolbar-count">
              <strong>{shown.length} {everywhere ? 'destinations' : 'flights'}</strong>
              {cheapest !== null && <span className="muted"> · from {money(cheapest)}</span>}
            </div>
            <div className="filters">
              <select className="pill" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label="Sort">
                <option value="price">Cheapest first</option><option value="duration">Fastest first</option><option value="date">Earliest first</option>
              </select>
              <select className="pill" value={maxStops} onChange={(e) => setMaxStops(Number(e.target.value))} aria-label="Stops">
                <option value={99}>Any stops</option><option value={1}>Up to 1 stop</option><option value={0}>Direct</option>
              </select>
              <select className="pill" value={airline} onChange={(e) => setAirline(e.target.value)} aria-label="Airline">
                <option value="">All airlines</option>
                {airlines.map((a) => <option key={a} value={a}>{airlineName(a)}</option>)}
              </select>
            </div>
          </div>
        )}

        {loading && <SearchingOverlay note={everywhere ? 'Looking around the world. This can take up to 20 seconds.' : undefined} />}
        {loading && !data && <Skeleton />}
        <div className={loading ? 'dim' : ''}>
          {data && (
            <GroupedResults list={shown} places={data.places} everywhere={everywhere} directOnly={searched.direct}
              render={(f, places) => (
                <FareCard key={f.id} f={f} places={places} best={sort === 'price' && f.id === shown[0]?.id && shown.length > 1} dateNote={dateNote(f)}
                  details={f.legs?.length || f.bookingToken ? (
                    <>
                      <Itinerary f={f} places={places} />
                      <BookingSites f={f} />
                    </>
                  ) : undefined} />
              )} />
          )}
          {data && !shown.length && !loading && (
            <EmptyState title="Google Flights found nothing for this search">Try ± 1 day, more airports, or another date.</EmptyState>
          )}
        </div>

        {!hasQuery && (
          <div className="features">
            <div className="feature">
              <span className="feature-icon"><Icon name="search" size={20} /></span>
              <strong>Many airports, one search</strong>
              <p>Add Brisbane, Gold Coast and Sunshine Coast together and compare every fare at once.</p>
            </div>
            <Link href="/explore" className="feature">
              <span className="feature-icon"><Icon name="globe" size={20} /></span>
              <strong>Explore anywhere</strong>
              <p>See the cheapest places to fly in the next 30, 60 or 90 days.</p>
            </Link>
            <Link href="/stopover" className="feature">
              <span className="feature-icon"><Icon name="pin" size={20} /></span>
              <strong>Find a stopover</strong>
              <p>Break up a long trip with a cheap few nights somewhere nice.</p>
            </Link>
          </div>
        )}
      </div>
    </>
  );
}

export default function Page() {
  return <RememberedSearch><SearchPage /></RememberedSearch>;
}
