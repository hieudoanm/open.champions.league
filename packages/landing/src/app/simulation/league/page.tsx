import type { Metadata } from 'next';
import Link from 'next/link';
import type { FC } from 'react';

export const metadata: Metadata = {
  title: 'League Simulators',
  description:
    'Two round-robin league formats: single round robin (15 rounds) or double round robin home-and-away (30 rounds).',
  alternates: { canonical: '/simulation/league' }
};

const VARIANTS = [
  {
    href: '/simulation/league/single',
    name: 'Single round robin',
    tagline: '16 clubs · 15 rounds · 120 matches',
    description:
      'Everyone plays everyone once — classic 3–1–0 scoring with goal-difference tiebreaks.'
  },
  {
    href: '/simulation/league/double',
    name: 'Double round robin',
    tagline: '16 clubs · 30 rounds · 240 matches',
    description:
      'Everyone plays everyone home and away — the traditional domestic-league format.'
  }
];

const LeagueHub: FC = () => (
  <main className="mx-auto w-full max-w-6xl px-5 py-10">
    <h1 className="mb-2 text-3xl font-bold">League</h1>
    <p className="mb-8 text-sm opacity-70">
      Two ways to run a 16-club round robin.
    </p>
    <div className="grid gap-4 md:grid-cols-2">
      {VARIANTS.map((f) => (
        <Link
          key={f.href}
          href={f.href}
          className="card bg-base-100 border-base-300 hover:border-primary border shadow transition-colors"
        >
          <div className="card-body">
            <h2 className="card-title">{f.name}</h2>
            <p className="text-xs font-semibold opacity-60">{f.tagline}</p>
            <p className="text-sm">{f.description}</p>
          </div>
        </Link>
      ))}
    </div>
  </main>
);

export default LeagueHub;
