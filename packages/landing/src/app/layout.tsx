import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import type { FC, ReactNode } from 'react';
import Footer from '@/components/landing/Footer';
import Navbar from '@/components/landing/Navbar';
import type { NavLink } from '@/components/landing/Navbar';
import {
  GITHUB_URL,
  JSON_LD,
  LOGO,
  OG_IMAGE,
  BASE_PATH,
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_TITLE,
  SITE_URL
} from '@/lib/seo';
import './globals.css';

const inter = Inter({ subsets: ['latin'] });

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('ucl-theme');if(!t){t='ucl-light';}document.documentElement.setAttribute('data-theme',t);}catch(e){}})();`;

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: SITE_NAME,
  title: {
    default: SITE_TITLE,
    template: `%s — ${SITE_NAME}`
  },
  description: SITE_DESCRIPTION,
  keywords: [
    'Champions League',
    'UEFA',
    'Swiss system',
    'football',
    'soccer',
    'tournament simulation',
    'pairings',
    'Buchholz'
  ],
  authors: [{ name: 'hieudoanm', url: GITHUB_URL }],
  creator: 'hieudoanm',
  publisher: 'hieudoanm',
  category: 'sports',
  alternates: { canonical: SITE_URL },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1
    }
  },
  formatDetection: { email: false, telephone: false, address: false },
  openGraph: {
    siteName: SITE_NAME,
    type: 'website',
    locale: 'en_US',
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    url: SITE_URL,
    images: [OG_IMAGE]
  },
  twitter: {
    card: 'summary_large_image',
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [OG_IMAGE.url]
  },
  icons: {
    icon: [
      { url: `${BASE_PATH}/favicon.svg`, type: 'image/svg+xml' },
      { url: `${BASE_PATH}/favicon.ico`, sizes: 'any' }
    ]
  },
  manifest: `${BASE_PATH}/manifest.webmanifest`
};

const NAV_LINKS: NavLink[] = [
  { label: 'Simulator', href: '/simulation', icon: 'trophy' }
];

interface RootLayoutProps {
  children: ReactNode;
}

const RootLayout: FC<RootLayoutProps> = ({ children }) => (
  <html
    lang="en"
    data-theme="ucl-light"
    suppressHydrationWarning
    className={`scroll-smooth antialiased motion-reduce:scroll-auto ${inter.className}`}
  >
    <body className="bg-base-100 text-base-content m-0 leading-relaxed">
      <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }}
      />
      <Navbar logoSrc={LOGO} links={NAV_LINKS} githubUrl={GITHUB_URL} />
      {children}
      <Footer
        name="open.champions.league"
        tagline="a pure Swiss-system Champions League"
        githubUrl={GITHUB_URL}
      />
    </body>
  </html>
);

export default RootLayout;
