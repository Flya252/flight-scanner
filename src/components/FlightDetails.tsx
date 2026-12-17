'use client';
import { useState } from 'react';
import type { BookingOption, FareOption } from '@/lib/types';
import type { Place } from '@/lib/airports';
import { fmtDate, fmtDuration, fmtTime, getJson, money } from '@/lib/format';
import { Icon } from './Icon';

/** Leg-by-leg itinerary with layovers, for live (Google Flights) fares. */
export function Itinerary({ f, places }: { f: FareOption; places: Record<string, Place> }) {
  if (!f.legs?.length) return null;
  return (
    <ol className="itin">
      {f.legs.map((l, i) => (
        <li key={i}>
          <div className="itin-leg">
            {l.airlineLogo ? <img src={l.airlineLogo} alt="" width={28} height={28} className="itin-logo" /> : <span className="itin-logo" />}
            <div className="itin-times">
              <div><strong>{fmtTime(l.departAt)}</strong> {l.fromName ?? places[l.from]?.name ?? l.from} <span className="muted">({l.from})</span></div>
              <div className="muted small itin-mid">
                {fmtDuration(l.durationMin)} · {l.airline} {l.flightNumber}
                {l.airplane ? ` · ${l.airplane}` : ''}
                {l.travelClass ? ` · ${l.travelClass}` : ''}
                {l.legroom ? ` · ${l.legroom} legroom` : ''}
              </div>
              <div>
                <strong>{fmtTime(l.arriveAt)}</strong> {l.toName ?? places[l.to]?.name ?? l.to} <span className="muted">({l.to})</span>
                {l.arriveAt.slice(0, 10) !== l.departAt.slice(0, 10) && <span className="date-note">arrives {fmtDate(l.arriveAt)}</span>}
              </div>
            </div>
          </div>
          {f.layovers?.[i] && (
            <div className="itin-layover small">
              <Icon name="pin" size={13} />
              {fmtDuration(f.layovers[i].durationMin)} stop in {f.layovers[i].name ?? f.layovers[i].airport}
              {f.layovers[i].overnight ? ' · overnight' : ''}
            </div>
          )}
        </li>
      ))}
    </ol>
  );
}

/** A form POST to Google's booking redirect, as SerpApi requires when post data is given. */
function BookLink({ o }: { o: BookingOption }) {
  if (!o.postData) {
    return <a className="book small-btn" href={o.url} target="_blank" rel="noopener noreferrer">Go to site <Icon name="arrow" size={14} /></a>;
  }
  const fields = [...new URLSearchParams(o.postData)];
  return (
    <form action={o.url} method="post" target="_blank" rel="noopener noreferrer">
      {fields.map(([k, v], i) => <input key={i} type="hidden" name={k} value={v} />)}
      <button className="book small-btn" type="submit">Go to site <Icon name="arrow" size={14} /></button>
    </form>
  );
}

/** "See booking sites": loads every seller and its price for a live one-way fare (uses one live search). */
export function BookingSites({ f, from, to, depart }: { f: FareOption; from: string; to: string; depart: string }) {
  const [state, setState] = useState<{ loading?: boolean; options?: BookingOption[]; error?: string }>({});
  if (!f.bookingToken) return null;

  const load = async () => {
    setState({ loading: true });
    try {
      const r = await getJson<{ options: BookingOption[] }>('/api/booking', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ token: f.bookingToken, from, to, depart }),
      });
      setState({ options: r.options });
    } catch (e) {
      setState({ error: (e as Error).message });
    }
  };

  if (!state.options) {
    return (
      <div className="sites-load">
        <button type="button" onClick={load} disabled={state.loading}>
          {state.loading ? 'Loading booking sites…' : 'Compare booking sites'}
        </button>
        <span className="muted small">Uses one of your free live searches.</span>
        {state.error && <span className="error small">{state.error}</span>}
      </div>
    );
  }
  if (!state.options.length) return <p className="muted small">No booking sites found for this flight. Try Google Flights.</p>;
  return (
    <ul className="sites">
      {state.options.map((o, i) => (
        <li key={i} className="site">
          <div className="site-name">
            {o.logos[0] ? <img src={o.logos[0]} alt="" width={24} height={24} /> : <span className="site-dot" />}
            <div>
              <strong>{o.seller}</strong>
              {o.isAirline && <span className="badge live">Airline</span>}
              <div className="muted small">{[o.title, ...o.baggage.slice(0, 2)].filter(Boolean).join(' · ')}</div>
            </div>
          </div>
          <div className="site-buy">
            {o.price !== undefined && <strong className="site-price">{money(o.price)}</strong>}
            <BookLink o={o} />
          </div>
        </li>
      ))}
    </ul>
  );
}
