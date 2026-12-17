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
