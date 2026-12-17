'use client';
import { createPortal } from 'react-dom';
export function PageHero({ title, subtitle, kicker, children }: { title: string; subtitle: string; kicker?: string; children: React.ReactNode }) {
  return (
    <section className="hero">
      <div className="hero-photo" aria-hidden="true" />
      <div className="container hero-inner">
        {kicker && <div className="hero-kicker">{kicker}</div>}
        <h1>{title}</h1>
        <p className="hero-sub">{subtitle}</p>
        {children}
      </div>
    </section>
  );
}

/** Placeholder cards shown while results load. */
export function Skeleton({ count = 4, tall = false }: { count?: number; tall?: boolean }) {
  return (
    <div className="results" aria-busy="true" aria-label="Loading">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className={`card skeleton${tall ? ' tall' : ''}`} />
      ))}
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="empty">
      <strong>{title}</strong>
      {children && <p>{children}</p>}
    </div>
  );
}

/** Full-screen "searching" window with a spinner, shown while a live search runs. */
export function SearchingOverlay({ title = 'Searching Google Flights', note }: { title?: string; note?: string }) {
  if (typeof document === 'undefined') return null;
  return createPortal(
    <div className="searching" role="status" aria-live="polite">
      <div className="searching-box">
        <span className="spinner" aria-hidden="true" />
        <strong>{title}…</strong>
        <span className="muted small">{note ?? 'Live prices take a few seconds.'}</span>
      </div>
    </div>,
    document.body,
  );
}
