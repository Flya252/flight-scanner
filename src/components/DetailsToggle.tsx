'use client';
import { useState } from 'react';

export function DetailsToggle({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="details">
      <button type="button" className="details-btn" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? 'Hide details' : 'Flight details and booking sites'}
        <span className={`chev${open ? ' up' : ''}`} aria-hidden="true">⌄</span>
      </button>
      {open && <div className="details-body">{children}</div>}
    </div>
  );
}
