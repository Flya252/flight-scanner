'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const LINKS = [
  { href: '/', label: 'Search' },
  { href: '/explore', label: 'Explore' },
  { href: '/stopover', label: 'Stopover' },
];

export function Nav() {
  const path = usePathname();
  if (path === '/login') return null;
  return (
    <header className="nav">
      <div className="container nav-inner">
        <Link href="/" className="brand">✈ Flight Scanner</Link>
        <nav>
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className={path === l.href ? 'active' : ''}>
              {l.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
