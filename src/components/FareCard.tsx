import type { FareOption } from '@/lib/types';
import type { Place } from '@/lib/airports';
import { airlineName } from '@/lib/airlines';
import { fmtDate, fmtDuration, fmtTime, money, stopsLabel } from '@/lib/format';
import { Icon } from './Icon';
import { DetailsToggle } from './DetailsToggle';

export function placeName(code: string, places: Record<string, Place>) {
  return places[code]?.city ?? code;
}

const MARK_COLORS = ['#2563eb', '#0891b2', '#7c3aed', '#db2777', '#ea580c', '#059669', '#4f46e5', '#b45309'];

/** Round coloured badge with the airline's code (placeholder for airline logos). */
export function AirlineMark({ code }: { code: string }) {
  let h = 0;
  for (const ch of code) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return (
    <span className="airline-mark" style={{ background: MARK_COLORS[h % MARK_COLORS.length] }} aria-hidden="true">
      {code.slice(0, 2)}
    </span>
  );
}

function flightNo(f: FareOption) {
  if (!f.flightNumber) return '';
  return /\s/.test(f.flightNumber) ? f.flightNumber : `${f.airline}${f.flightNumber}`;
}

export function FareSummary({ f, places, dateNote }: { f: FareOption; places: Record<string, Place>; dateNote?: string }) {
  const time = fmtTime(f.departAt);
  const dur = fmtDuration(f.durationMin);
  return (
    <div className="trip">
      <div className="trip-airline">
        {f.airlineLogo ? <img src={f.airlineLogo} alt="" width={40} height={40} className="airline-logo" /> : <AirlineMark code={f.airline} />}
        <div>
          <div className="trip-airline-name">{airlineName(f.airline)}</div>
          <div className="muted small">{flightNo(f) || 'Flight details on booking'}</div>
        </div>
      </div>
      <div className="trip-route">
        <div className="trip-end">
          <span className="code">{f.origin}</span>
          <span className="muted small">{placeName(f.origin, places)}</span>
        </div>
        <div className="trip-line">
          <span className="small muted">{dur ?? ''}</span>
          <span className="line"><Icon name="plane" size={14} className="line-plane" /></span>
          <span className={`small ${f.stops === 0 ? 'good' : 'muted'}`}>{stopsLabel(f.stops)}</span>
        </div>
        <div className="trip-end right">
          <span className="code">{f.destination}</span>
          <span className="muted small">{placeName(f.destination, places)}</span>
        </div>
      </div>
      <div className="trip-when small">
        <Icon name="calendar" size={14} />
        <span>
          {fmtDate(f.departAt)}
          {time ? `, ${time}` : ''}
          {f.returnAt ? ` · back ${fmtDate(f.returnAt)}` : ''}
        </span>
        {dateNote && <span className="date-note">{dateNote}</span>}
      </div>
    </div>
  );
}

export function SourceBadge({ f }: { f: FareOption }) {
  return f.source === 'live' ? (
    <span className="badge live"><Icon name="bolt" size={11} />Live price</span>
  ) : (
    <span className="badge">Found recently</span>
  );
}

export function FareCard({
  f,
  places,
  extra,
  best,
  dateNote,
  details,
}: {
  f: FareOption;
  places: Record<string, Place>;
  extra?: React.ReactNode;
  best?: boolean;
  dateNote?: string;
  /** Extra panel (itinerary, booking sites) shown when "Details" is opened. */
  details?: React.ReactNode;
}) {
  return (
    <div className={`card fare${best ? ' best' : ''}`}>
      {best && <span className="ribbon">Cheapest</span>}
      <FareSummary f={f} places={places} dateNote={dateNote} />
      <div className="fare-side">
        <div className="price-block">
          <div className="price">{money(f.price)}</div>
          <SourceBadge f={f} />
        </div>
        <div className="fare-actions">
          {extra}
          {f.altUrl && (
            <a href={f.altUrl} target="_blank" rel="noopener noreferrer" className="small link-quiet">
              Google Flights
            </a>
          )}
          <a className="book" href={f.bookingUrl} target="_blank" rel="noopener sponsored">
            View deal <Icon name="arrow" size={16} />
          </a>
        </div>
      </div>
      {details && <DetailsToggle>{details}</DetailsToggle>}
    </div>
  );
}
