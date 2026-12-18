import type { Metadata } from 'next';
import Link from 'next/link';
import type { FC } from 'react';
import { PiArrowRight, PiGitBranch, PiTrophy } from 'react-icons/pi';

export const metadata: Metadata = {
  title: 'Swiss Simulators',
  description:
    'Two Swiss-system formats — the full 15-round league phase, or a 10-round Swiss phase feeding a top-8 knockout bracket.',
  alternates: { canonical: '/simulation/swiss' }
};

const FORMATS = [
  {
    href: '/simulation/swiss/knockout',
    name: 'Swiss + Knockout',
    tagline: '32 clubs · 10 rounds + top-8 cup',
    description:
      'Ten rounds of Swiss pairings, then the top eight advance to a two-legged quarter-final, semi-final and final — seeded home and away.',
    icon: PiGitBranch
  },
  {
    href: '/simulation/swiss/full',
    name: 'Full Swiss',
    tagline: '32 clubs · 15 rounds · 240 matches',
    description:
      'The complete Swiss league phase: score-group pairings with no rematches, Buchholz tiebreakers, 1–0.5–0 scoring.',
    icon: PiTrophy
  }
];

const SwissHub: FC = () => (
  <main className="mx-auto w-full max-w-6xl px-5 py-10">
    <h1 className="mb-2 text-3xl font-bold">Swiss formats</h1>
    <p className="mb-8 text-sm opacity-70">
      Two ways to run the Swiss league phase — pick a format and play.
    </p>
    <div className="grid gap-4 md:grid-cols-2">
      {FORMATS.map((f) => {
        const Icon = f.icon;
        return (
          <Link
            key={f.href}
            href={f.href}
            className="card bg-base-100 border-base-300 hover:border-primary border shadow transition-colors"
          >
            <div className="card-body">
              <div className="flex items-center justify-between">
                <h2 className="card-title">{f.name}</h2>
                <span className="bg-base-200 flex h-10 w-10 items-center justify-center rounded-xl">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
              </div>
              <p className="text-xs font-semibold opacity-60">{f.tagline}</p>
              <p className="text-sm">{f.description}</p>
              <span className="mt-2 inline-flex items-center gap-1 text-sm font-semibold">
                Open <PiArrowRight className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
          </Link>
        );
      })}
    </div>
  </main>
);

export default SwissHub;
