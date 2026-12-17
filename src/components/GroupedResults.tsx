'use client';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import type { FareOption } from '@/lib/types';
import type { Place } from '@/lib/airports';
import { getJson, money } from '@/lib/format';
import { Icon } from './Icon';
import { Skeleton } from './PageHero';

type CityGroup = { key: string; city: string; fares: FareOption[] };
type CountryGroup = { country: string; cities: CityGroup[]; cheapest: number };

export function placeOf(f: FareOption, places: Record<string, Place>) {
  const p = places[f.destination];
  return { city: p?.city ?? f.destCity ?? f.destination, country: p?.country ?? f.destCountry ?? 'Other' };
}

/** Country -> city groups, keeping the order of the (already sorted) list. */
export function groupByPlace(list: FareOption[], places: Record<string, Place>): CountryGroup[] {
  const countries = new Map<string, Map<string, CityGroup>>();
  for (const f of list) {
    const { city, country } = placeOf(f, places);
    if (!countries.has(country)) countries.set(country, new Map());
    const cities = countries.get(country)!;
    const key = `${country}|${city}`;
    if (!cities.has(key)) cities.set(key, { key, city, fares: [] });
    cities.get(key)!.fares.push(f);
  }
  return [...countries].map(([country, cities]) => ({
    country,
    cities: [...cities.values()],
    cheapest: Math.min(...[...cities.values()].flatMap((c) => c.fares.map((f) => f.price))),
  }));
}

const FIRST = 4;

/** Every flight to one place, loaded on demand (one live search). */
function AllFlights({ f, directOnly, render, onLoaded }: { f: FareOption; directOnly?: boolean; onLoaded: () => void; render: (f: FareOption, places: Record<string, Place>) => React.ReactNode }) {
  const [state, setState] = useState<{ loading?: boolean; data?: { results: FareOption[]; places: Record<string, Place> }; error?: string }>({});
  const load = async () => {
    setState({ loading: true });
    const p = new URLSearchParams({ from: f.origin, to: f.destination, depart: f.departAt.slice(0, 10), flex: '0' });
    if (f.returnAt) p.set('return', f.returnAt.slice(0, 10));
    if (directOnly) p.set('direct', '1');
    try {
      const data = await getJson<{ results: FareOption[]; places: Record<string, Place> }>(`/api/search?${p}`);
      setState({ data });
      if (data.results.length) onLoaded();
    } catch (e) {
      setState({ error: (e as Error).message });
    }
  };
  if (state.data) {
    if (!state.data.results.length) return <p className="muted small city-note">Google Flights has no other flights for this day.</p>;
    return <div className="results">{state.data.results.map((x) => render(x, state.data!.places))}</div>;
  }
  return (
    <div className="city-more">
      <button type="button" className="ghost-btn" onClick={load} disabled={state.loading}>
        <Icon name="plane" size={15} />
        {state.loading ? 'Loading every flight…' : 'See every flight on this day'}
      </button>
      {state.loading && <Skeleton />}
      {state.error && <span className="error small">{state.error}</span>}
    </div>
  );
}

function City({ g, everywhere, directOnly, render, places }: {
  g: CityGroup; everywhere: boolean; directOnly?: boolean; places: Record<string, Place>;
  render: (f: FareOption, places: Record<string, Place>) => React.ReactNode;
}) {
  const [all, setAll] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const shown = all ? g.fares : g.fares.slice(0, FIRST);
  return (
    <div className="city-group">
      <div className="city-head">
        <Icon name="pin" size={15} />
        <strong>{g.city}</strong>
        <span className="muted small">
          {everywhere ? `from ${money(g.fares[0].price)}` : `${g.fares.length} flight${g.fares.length === 1 ? '' : 's'} · from ${money(Math.min(...g.fares.map((f) => f.price)))}`}
        </span>
      </div>
      {!expanded && <div className="results">{shown.map((f) => render(f, places))}</div>}
      {!expanded && !all && g.fares.length > FIRST && (
        <button type="button" className="ghost-btn" onClick={() => setAll(true)}>Show all {g.fares.length} flights</button>
      )}
      {everywhere && <AllFlights f={g.fares[0]} directOnly={directOnly} render={render} onLoaded={() => setExpanded(true)} />}
    </div>
  );
}

const TINTS = [['#0ea5e9', '#2563eb'], ['#f97316', '#db2777'], ['#10b981', '#0891b2'], ['#8b5cf6', '#4f46e5'], ['#f59e0b', '#ea580c'], ['#06b6d4', '#0d9488']];
function tint(s: string) {
  let h = 0;
  for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const [a, b] = TINTS[h % TINTS.length];
  return `linear-gradient(135deg, ${a}, ${b})`;
}

const stopsText = (n: number) => (n === 0 ? 'Direct' : `${n} stop${n > 1 ? 's' : ''}`);

/** Pop-up with every city in a country. Full screen on phones. */
function CountrySheet({ c, onClose, children }: { c: CountryGroup; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [onClose]);
  return createPortal(
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={`Flights to ${c.country}`} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head">
          <div>
            <h2>{c.country}</h2>
            <span className="muted small">{c.cities.length} {c.cities.length === 1 ? 'city' : 'cities'} · from {money(c.cheapest)}</span>
          </div>
          <button type="button" className="sheet-close" onClick={onClose} aria-label="Close">×</button>
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

/** Everywhere: a picture card per country, cheapest city labelled. Opens a pop-up with every city. */
function CountryGrid({ groups, places, directOnly, render }: {
  groups: CountryGroup[]; places: Record<string, Place>; directOnly?: boolean;
  render: (f: FareOption, places: Record<string, Place>) => React.ReactNode;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const sorted = [...groups].sort((a, b) => a.cheapest - b.cheapest);
  const current = sorted.find((c) => c.country === open);
  return (
    <>
      <div className="country-grid">
        {sorted.map((c) => {
          const best = c.cities.flatMap((g) => g.fares.map((f) => ({ f, city: g.city }))).sort((a, b) => a.f.price - b.f.price)[0];
          const img = c.cities.flatMap((g) => g.fares).find((f) => f.image)?.image;
          return (
            <button type="button" key={c.country} className="country-card" onClick={() => setOpen(c.country)}>
              <span className="country-img" style={{ background: tint(c.country) }}>
                {img && <img src={img} alt="" loading="lazy" />}
                <span className="country-tag"><Icon name="pin" size={12} />Cheapest: {best.city}</span>
              </span>
              <span className="country-info">
                <span className="country-name">{c.country}</span>
                <span className="country-row">
                  <span className="muted">{best.f.assumedReturn ? 'Return flights from' : 'Flights from'}</span>
                  <strong className="country-price">{money(c.cheapest)}</strong>
                </span>
                <span className="country-row small">
                  <span className={best.f.stops === 0 ? 'good' : 'muted'}>{stopsText(best.f.stops)}</span>
                  <span className="muted">{c.cities.length} {c.cities.length === 1 ? 'city' : 'cities'}</span>
                </span>
              </span>
            </button>
          );
        })}
      </div>
      {current && (
        <CountrySheet c={current} onClose={() => setOpen(null)}>
          {current.cities.map((g) => <City key={g.key} g={g} everywhere directOnly={directOnly} render={render} places={places} />)}
        </CountrySheet>
      )}
    </>
  );
}

/** Results grouped by country, then city. A single place is shown as a plain list. */
export function GroupedResults({ list, places, everywhere, directOnly, render }: {
  list: FareOption[]; places: Record<string, Place>; everywhere: boolean; directOnly?: boolean;
  render: (f: FareOption, places: Record<string, Place>) => React.ReactNode;
}) {
  const groups = groupByPlace(list, places);
  const cityCount = groups.reduce((n, g) => n + g.cities.length, 0);
  if (everywhere) return <CountryGrid groups={groups} places={places} directOnly={directOnly} render={render} />;
  if (cityCount <= 1 && !everywhere) return <div className="results">{list.map((f) => render(f, places))}</div>;
  return (
    <div className="groups">
      {groups.map((c) => (
        <section key={c.country} className="country-group">
          <h2 className="country-head">
            <span>{c.country}</span>
            <span className="muted small">{c.cities.length} {c.cities.length === 1 ? 'city' : 'cities'} · from {money(c.cheapest)}</span>
          </h2>
          {c.cities.map((g) => <City key={g.key} g={g} everywhere={everywhere} directOnly={directOnly} render={render} places={places} />)}
        </section>
      ))}
    </div>
  );
}
