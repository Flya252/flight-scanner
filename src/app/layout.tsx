import type { Metadata } from 'next';
import { Inter, Manrope } from 'next/font/google';
import { Nav } from '@/components/Nav';
import { Logo } from '@/components/Logo';
import './globals.css';

const inter = Inter({ variable: '--font-inter', subsets: ['latin'] });
const manrope = Manrope({ variable: '--font-manrope', subsets: ['latin'], weight: ['600', '700', '800'] });

export const viewport = { themeColor: '#0B1F3A' };

export const metadata: Metadata = {
  title: 'Flight Scanner',
  description: 'Multi-airport flight search, explore and stopover finder',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en-AU" className={`${inter.variable} ${manrope.variable}`}>
      <body>
        <Nav />
        <main>{children}</main>
        <footer className="footer">
          <div className="container footer-inner">
            <Logo />
          </div>
        </footer>
      </body>
    </html>
  );
}
