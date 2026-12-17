'use client';
import { useEffect, useRef, useState } from 'react';

import { Icon } from './Icon';

type Suggestion = { iata: string; name: string; city: string; country: string; kind?: 'city' | 'airport'; airports?: string[] };

/** City names for city codes picked in this visit, so chips can say "London" rather than "LON". */
const cityLabels = new Map<string, string>();

/** Special value for "fly anywhere" (matches the search API's `to=everywhere`). */
export const EVERYWHERE = 'everywhere';

export function AirportInput({
  label,
  value,
  onChange,
  max = 4,
  placeholder = 'City or code',
  allowEverywhere = false,
}: {
  label: string;
  value: string[];
  onChange: (v: string[]) => void;
  max?: number;
  placeholder?: string;
  allowEverywhere?: boolean;
}) {
  const [text, setText] = useState('');
  const [items, setItems] = useState<Suggestion[]>([]);
  const [hi, setHi] = useState(0);
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const q = text.trim();
    if (q.length < 2) return;
    const ctl = new AbortController();
    const t = setTimeout(() => {
      fetch(`/api/airports?q=${encodeURIComponent(q)}`, { signal: ctl.signal })
        .then((r) => r.json())
        .then((r: Suggestion[]) => {
          setItems(r.filter((s) => !value.includes(s.iata)));
          setHi(0);
          setOpen(true);
        })
        .catch(() => {});
    }, 150);
    return () => {
      clearTimeout(t);
      ctl.abort();
    };
  }, [text, value]);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const isEverywhere = value.length === 1 && value[0] === EVERYWHERE;
  const visible = text.trim().length >= 2 ? items : [];
  const offerEverywhere = allowEverywhere && !value.length && (!text.trim() || 'everywhere'.startsWith(text.trim().toLowerCase()));
  const pickEverywhere = () => {
    onChange([EVERYWHERE]);
    setText('');
    setItems([]);
    setOpen(false);
  };
  const add = (code: string) => {
    const c = code.toUpperCase();
    const sug = items.find((i) => i.iata === c && i.kind === 'city');
    if (sug) cityLabels.set(c, sug.city);
    if (!/^[A-Z]{3}$/.test(c) || value.includes(c) || value.length >= max) return;
    onChange([...value, c]);
    setText('');
    setItems([]);
    setOpen(false);
  };

  const onKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setHi((h) => Math.min(h + 1, items.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setHi((h) => Math.max(h - 1, 0)); }
    else if (e.key === 'Enter' || e.key === ',' || e.key === 'Tab') {
      if (offerEverywhere && open && text.trim() && !visible.length) { e.preventDefault(); pickEverywhere(); return; }
      const pick = open && visible[hi] ? visible[hi].iata : text.trim();
      if (pick) {
        if (e.key !== 'Tab') e.preventDefault();
        add(pick);
      }
    } else if (e.key === 'Backspace' && !text && value.length) onChange(value.slice(0, -1));
    else if (e.key === 'Escape') setOpen(false);
  };

  return (
    <label className="field grow">
      <span>{label}</span>
      <div className="chips" ref={boxRef}>
        {value.map((c) => (
          <span className={`chip${c === EVERYWHERE ? ' everywhere' : ''}`} key={c}>
            {c === EVERYWHERE ? <><Icon name="globe" size={14} />Everywhere</> : cityLabels.has(c) ? <span title="All airports">{cityLabels.get(c)} <small className="chip-sub">all airports</small></span> : c}
            <button type="button" aria-label={`Remove ${c}`} onClick={() => onChange(value.filter((v) => v !== c))}>
              ×
            </button>
          </span>
        ))}
        {value.length < max && !isEverywhere && (
          <input
            value={text}
            placeholder={value.length ? 'Add another' : placeholder}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={onKey}
            onFocus={() => (items.length || offerEverywhere) && setOpen(true)}
            onClick={() => offerEverywhere && setOpen(true)}
          />
        )}
        {open && (visible.length > 0 || offerEverywhere) && (
          <div className="suggest" role="listbox">
            {offerEverywhere && (
              <button type="button" className="suggest-everywhere" onMouseDown={(e) => { e.preventDefault(); pickEverywhere(); }}>
                <Icon name="globe" size={18} />
                <span><strong>Everywhere</strong><span className="muted small">Cheapest places to fly on your dates</span></span>
              </button>
            )}
            {visible.map((s, i) => (
              <button
                type="button"
                key={`${s.kind}-${s.iata}`}
                className={`${i === hi ? 'hi' : ''}${s.kind === 'city' ? ' sug-city' : ''}${s.kind === 'airport' && visible.some((v) => v.kind === 'city' && v.airports?.includes(s.iata)) ? ' sug-sub' : ''}`}
                onMouseDown={(e) => { e.preventDefault(); add(s.iata); }}
              >
                {s.kind === 'city' ? (
                  <><Icon name="pin" size={16} /><span><strong className="sug-name">{s.city}</strong> <span className="muted small">· {s.country}</span><br /><span className="muted small">{s.name}</span></span></>
                ) : (
                  <><strong>{s.iata}</strong> {s.city} <span className="muted small">· {s.name}, {s.country}</span></>
                )}
              </button>
            ))}
          </div>
        )}
      </div>
    </label>
  );
}
