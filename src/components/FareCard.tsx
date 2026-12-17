import type { FareOption } from '@/lib/types';
import type { Place } from '@/lib/airports';
import { airlineName } from '@/lib/airlines';
import { fmtDate, fmtDuration, fmtTime, money, stopsLabel } from '@/lib/format';

export function placeName(code: string, places: Record<string, Place>) {
  return places[code]?.city ?? code;
}

export function FareSummary({ f, places }: { f: FareOption; places: Record<string, Place> }) {
  const time = fmtTime(f.departAt);
  const dur = fmtDuration(f.durationMin);
  return (
    <div>
      <div className="route">
        {placeName(f.origin, places)} ({f.origin}) → {placeName(f.destination, places)} ({f.destination})
      </div>
      <div className="muted small">
        {fmtDate(f.departAt)}
        {time ? ` ${time}` : ''}
        {f.returnAt ? ` · return ${fmtDate(f.returnAt)}` : ''} · {airlineName(f.airline)}
        {f.flightNumber && !/\s/.test(f.flightNumber) ? ` ${f.airline}${f.flightNumber}` : f.flightNumber ? ` ${f.flightNumber}` : ''}
        {' · '}
        {stopsLabel(f.stops)}
        {dur ? ` · ${dur}` : ''}
      </div>
    </div>
  );
}

export function SourceBadge({ f }: { f: FareOption }) {
  return f.source === 'live' ? <span className="badge live">Live price</span> : <span className="badge">Found recently</span>;
}

export function FareCard({
  f,
  places,
  extra,
}: {
  f: FareOption;
  places: Record<string, Place>;
  extra?: React.ReactNode;
}) {
  return (
    <div className="card fare">
      <FareSummary f={f} places={places} />
      <div className="actions">
        <div className="price">{money(f.price)}</div>
        <SourceBadge f={f} />
        <div className="row" style={{ justifyContent: 'flex-end', gap: 8 }}>
          {extra}
          {f.altUrl && (
            <a href={f.altUrl} target="_blank" rel="noopener noreferrer" className="small">
              Google Flights
            </a>
          )}
          <a className="book" href={f.bookingUrl} target="_blank" rel="noopener sponsored">
            View deal
          </a>
        </div>
      </div>
    </div>
  );
}
