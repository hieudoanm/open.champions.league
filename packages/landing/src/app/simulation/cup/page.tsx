import type { Metadata } from 'next';
import Link from 'next/link';
import type { FC } from 'react';

export const metadata: Metadata = {
  title: 'Cup Simulators',
  description:
    'Two knockout cup formats: single elimination with two-legged ties, or double elimination with winners and losers brackets.',
  alternates: { canonical: '/simulation/cup' }
};

const VARIANTS = [
  {
    href: '/simulation/cup/single',
    name: 'Single elimination',
    tagline: '128 clubs · two-legged ties · 253 matches',
    description:
      'A tennis-style seeded knockout: two-legged ties all the way to a neutral final — the champion plays 13 matches.'
  },
  {
    href: '/simulation/cup/double',
    name: 'Double elimination',
    tagline: '128 clubs · winners + losers brackets · ~254 matches',
    description:
      'Lose twice and you are out: winners and losers brackets converge on a grand final with a possible bracket reset.'
  }
];

const CupHub: FC = () => (
  <main className="mx-auto w-full max-w-6xl px-5 py-10">
    <h1 className="mb-2 text-3xl font-bold">Cup</h1>
    <p className="mb-8 text-sm opacity-70">
      Two ways to run a 128-club knockout.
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

export default CupHub;
