/** Placeholder logo: a plane climbing over a horizon, inside a rounded tile. */
export function LogoMark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="logo-mark">
      <defs>
        <linearGradient id="fs-logo-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#38bdf8" />
          <stop offset="1" stopColor="#1d4ed8" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#fs-logo-bg)" />
      <path d="M10 46c12-6 32-6 44 0" fill="none" stroke="#fff" strokeOpacity=".45" strokeWidth="3" strokeLinecap="round" />
      <path
        fill="#fff"
        d="M47.6 16.4c1.6-1.6 4.2-1.9 5.2-.9s.7 3.6-.9 5.2l-6.1 6.1 3.4 15.3-3 3-6.6-11.8-6.2 6.2.6 5.4-2.3 2.3-3.4-6.5-6.5-3.4 2.3-2.3 5.4.6 6.2-6.2-11.8-6.6 3-3 15.3 3.4z"
      />
    </svg>
  );
}

export function Logo() {
  return (
    <span className="logo">
      <LogoMark />
      <span className="logo-word">
        Flight<span>Scanner</span>
      </span>
    </span>
  );
}
