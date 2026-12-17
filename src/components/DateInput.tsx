'use client';
import { useEffect, useRef, useState } from 'react';
import { plusDays } from '@/lib/format';
import { Icon } from './Icon';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DOW = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
const pad = (n: number) => String(n).padStart(2, '0');
const iso = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;

function label(v: string) {
  const d = new Date(`${v}T00:00:00Z`);
  return d.toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

/**
 * Date field with its own calendar. Dates before today (or before `min`) can't be picked.
 * `rangeStart` highlights the days between it and the hovered/picked date (for return dates).
 */
export function DateInput({
  label: fieldLabel,
  value,
  onChange,
  min,
  optional = false,
  placeholder = 'Add date',
  rangeStart,
}: {
  label: React.ReactNode;
  value: string;
  onChange: (v: string) => void;
  min?: string;
  optional?: boolean;
  placeholder?: string;
  rangeStart?: string;
}) {
  const today = plusDays(0);
  const floor = min && min > today ? min : today;
  const start = value || floor;
  const [open, setOpen] = useState(false);
  const [view, setView] = useState({ y: Number(start.slice(0, 4)), m: Number(start.slice(5, 7)) - 1 });
  const [hover, setHover] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
  }, [open]);

  const toggle = () => {
    if (!open) {
      const s = value || floor;
      setView({ y: Number(s.slice(0, 4)), m: Number(s.slice(5, 7)) - 1 });
    }
    setOpen(!open);
  };
  const shift = (n: number) => setView(({ y, m }) => { const t = y * 12 + m + n; return { y: Math.floor(t / 12), m: t % 12 }; });
  const canPrev = view.y * 12 + view.m > Number(floor.slice(0, 4)) * 12 + Number(floor.slice(5, 7)) - 1;

  const first = new Date(Date.UTC(view.y, view.m, 1)).getUTCDay(); // 0 = Sunday
  const lead = (first + 6) % 7;
  const days = new Date(Date.UTC(view.y, view.m + 1, 0)).getUTCDate();
  const cells: (string | null)[] = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => iso(view.y, view.m, i + 1))];
  const end = value || hover;

  return (
    <div className="field date-field" ref={box}>
      <span>{fieldLabel}</span>
      <button type="button" className={`date-btn${open ? ' open' : ''}${value ? '' : ' is-empty'}`} onClick={toggle} aria-haspopup="dialog" aria-expanded={open}>
        <Icon name="calendar" size={17} />
        <span>{value ? label(value) : placeholder}</span>
        {optional && value && (
          <span
            role="button"
            tabIndex={0}
            className="date-clear"
            aria-label="Clear date"
            onClick={(e) => { e.stopPropagation(); onChange(''); }}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.stopPropagation(); onChange(''); } }}
          >×</span>
        )}
      </button>
      {open && (
        <div className="cal" role="dialog" aria-label="Choose a date">
          <div className="cal-head">
            <button type="button" className="cal-nav" onClick={() => shift(-1)} disabled={!canPrev} aria-label="Previous month">‹</button>
            <strong>{MONTHS[view.m]} {view.y}</strong>
            <button type="button" className="cal-nav" onClick={() => shift(1)} aria-label="Next month">›</button>
          </div>
          <div className="cal-grid">
            {DOW.map((d) => <span key={d} className="cal-dow">{d}</span>)}
            {cells.map((d, i) => {
              if (!d) return <span key={`b${i}`} />;
              const past = d < floor;
              const inRange = rangeStart && end && d > rangeStart && d < end;
              const cls = ['cal-day', d === value && 'on', d === today && 'today', d === rangeStart && 'start', inRange && 'range'].filter(Boolean).join(' ');
              return (
                <button
                  type="button"
                  key={d}
                  className={cls}
                  disabled={past}
                  onMouseEnter={() => setHover(d)}
                  onMouseLeave={() => setHover(null)}
                  onClick={() => { onChange(d); setOpen(false); }}
                  aria-label={label(d)}
                  aria-pressed={d === value}
                >
                  {Number(d.slice(8))}
                </button>
              );
            })}
          </div>
          <div className="cal-foot">
            {optional ? <button type="button" className="cal-link" onClick={() => { onChange(''); setOpen(false); }}>No date</button> : <span />}
            {today >= floor && <button type="button" className="cal-link" onClick={() => { onChange(today); setOpen(false); }}>Today</button>}
          </div>
        </div>
      )}
    </div>
  );
}

/** Pill-style on/off switch that sits in a form row like the other fields. */
export function ToggleField({ label: text, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="field">
      <span>Stops</span>
      <button type="button" role="switch" aria-checked={checked} className={`toggle${checked ? ' on' : ''}`} onClick={() => onChange(!checked)}>
        <span className="switch" aria-hidden="true" />
        {text}
      </button>
    </div>
  );
}
