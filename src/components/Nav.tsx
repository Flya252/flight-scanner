'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Logo } from './Logo';
import { Icon, type IconName } from './Icon';
import { Suspense } from 'react';
import { UsageBadge } from './UsageBadge';

const LINKS: { href: string; label: string; icon: IconName }[] = [
  { href: '/', label: 'Search', icon: 'search' },
  { href: '/explore', label: 'Explore', icon: 'globe' },
  { href: '/stopover', label: 'Stopover', icon: 'pin' },
];

export function Nav() {
  const path = usePathname();
  if (path === '/login') return null;
  return (
    <>
      <header className="nav">
        <div className="container nav-inner">
          <Link href="/" className="brand" aria-label="Flight Scanner home">
            <Logo />
          </Link>
          <nav className="nav-links" aria-label="Main">
            {LINKS.map((l) => (
              <Link key={l.href} href={l.href} className={path === l.href ? 'active' : ''}>
                <Icon name={l.icon} size={16} />
                {l.label}
              </Link>
            ))}
          </nav>
          <Suspense fallback={null}><UsageBadge /></Suspense>
        </div>
      </header>
      <nav className="tabbar" aria-label="Main">
        {LINKS.map((l) => (
          <Link key={l.href} href={l.href} className={path === l.href ? 'active' : ''}>
            <Icon name={l.icon} size={22} />
            <span>{l.label}</span>
          </Link>
        ))}
      </nav>
    </>
  );
}
