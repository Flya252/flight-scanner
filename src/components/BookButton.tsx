'use client';
import { useState } from 'react';
import type { BookingOption, FareOption } from '@/lib/types';
import { getJson } from '@/lib/format';
import { Icon } from './Icon';

/** Loads the booking sites for a flight (one live search). Uses the flight's own airports. */
export function loadBookingOptions(f: FareOption) {
  return getJson<{ options: BookingOption[] }>('/api/booking', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ token: f.bookingToken, from: f.origin, to: f.destination, depart: f.departAt.slice(0, 10) }),
  }).then((r) => r.options);
}

/** Send a window to a seller: a plain link, or a form POST when Google gives post data. */
export function openSeller(o: BookingOption, win: Window | null) {
  if (!o.postData) {
    if (win) win.location.href = o.url;
    else window.open(o.url, '_blank', 'noopener');
    return;
  }
  const form = document.createElement('form');
  form.method = 'post';
  form.action = o.url;
  form.target = win?.name || '_blank';
  for (const [k, v] of new URLSearchParams(o.postData)) {
    const i = document.createElement('input');
    i.type = 'hidden';
    i.name = k;
    i.value = v;
    form.appendChild(i);
  }
  document.body.appendChild(form);
  form.submit();
  form.remove();
}

/**
 * The main button on a fare. One-way Google Flights results go straight to the cheapest
 * airline or travel agent selling that flight; anything else opens the deal on Google.
 */
export function BookButton({ f }: { f: FareOption }) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  if (!f.bookingToken) {
    return (
      <a className="book" href={f.bookingUrl} target="_blank" rel="noopener noreferrer">
        View deal <Icon name="arrow" size={16} />
      </a>
    );
  }
  const go = async () => {
    // Open the tab now (inside the click) so pop-up blockers allow it, then point it at the seller.
    const name = `fs-book-${Date.now()}`;
    const win = window.open('about:blank', name);
    if (win) win.opener = null;
    setBusy(true);
    setNote(null);
    try {
      const options = await loadBookingOptions(f);
      const best = options[0];
      if (best) {
        openSeller(best, win);
        setNote(`Opened ${best.seller}`);
      } else {
        if (win) win.location.href = f.bookingUrl;
        setNote('No direct seller, opened Google Flights');
      }
    } catch {
      // The deal may have expired since the search; show it on Google Flights instead.
      if (win) win.location.href = f.bookingUrl;
      else window.open(f.bookingUrl, '_blank', 'noopener');
      setNote('Opened Google Flights');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="book-wrap">
      <button type="button" className="book" onClick={go} disabled={busy}>
        {busy ? 'Finding deal…' : 'Book deal'} <Icon name="arrow" size={16} />
      </button>
      {note && <span className="muted small book-note">{note}</span>}
    </div>
  );
}
