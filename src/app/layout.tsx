import type { Metadata } from 'next';
import { Geist } from 'next/font/google';
import { Nav } from '@/components/Nav';
import { Logo } from '@/components/Logo';
import './globals.css';

const geist = Geist({ variable: '--font-geist-sans', subsets: ['latin'] });

export const viewport = { themeColor: '#0a1a3f' };

export const metadata: Metadata = {
  title: 'Flight Scanner',
  description: 'Multi-airport flight search, explore and stopover finder',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en-AU" className={geist.variable}>
      <body>
        <Nav />
        <main>{children}</main>
        <footer className="footer">
          <div className="container footer-inner">
            <Logo />
            <p>
              Prices come from recent searches and can change. When you book through links on this site we may earn a
              small commission from the travel company. It doesn&apos;t change the price you pay.
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
